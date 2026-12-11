import os
import time

from collections import deque
from contextvars import ContextVar
from pathlib import Path
from dotenv import load_dotenv
from threading import Lock, BoundedSemaphore
from starlette.responses import JSONResponse


# main imports security before the AI modules; load local settings here.
# Environment variables supplied by the host always take precedence.
load_dotenv(Path(__file__).with_name(".env"), override=False)


def env_limit(name, default, minimum=1):
    value = os.getenv(name, str(default))
    try:
        number = int(value)
    except ValueError:
        raise ValueError(f"{name} must be an integer.") from None
    if not minimum <= number <= 1000000:
        raise ValueError(f"{name} must be between {minimum} and 1000000.")
    return number


MAX_BODY_BYTES = 128 * 1024
AI_REQUESTS_PER_MINUTE = env_limit("AI_REQUESTS_PER_MINUTE", 10)
AI_REQUESTS_PER_DAY = env_limit("AI_REQUESTS_PER_DAY", 200)
POST_REQUESTS_PER_MINUTE = env_limit("POST_REQUESTS_PER_MINUTE", 60)
MAX_SUGGESTIONS_PER_SESSION = env_limit("AI_SUGGESTIONS_PER_SESSION", 16)
# Off by default: reverse proxies can present one shared client address.
AI_REQUESTS_PER_CLIENT_PER_DAY = env_limit("AI_REQUESTS_PER_CLIENT_PER_DAY", 0, 0)


class RateLimiter:

    def __init__(self, limit, window_seconds):
        self.limit = limit
        self.window = window_seconds
        self.timestamps = deque()
        self.lock = Lock()

    def allow(self):

        with self.lock:

            now = time.monotonic()

            while (
                self.timestamps
                and now - self.timestamps[0] >= self.window
            ):
                self.timestamps.popleft()

            if len(self.timestamps) >= self.limit:
                return False

            self.timestamps.append(now)

            return True


# Limits shared across the backend process.

post_limiter = RateLimiter(POST_REQUESTS_PER_MINUTE, 60)

ai_minute_limiter = RateLimiter(
    AI_REQUESTS_PER_MINUTE, 60
)

ai_daily_limiter = RateLimiter(
    AI_REQUESTS_PER_DAY, 86400
)

ai_slots = BoundedSemaphore(1)


class AILimitError(Exception):
    pass


# Provider attempts count separately, including unsuccessful requests and
# explicit structured-output retries. Limits are per process, not per API key.
provider_limiters = {
    "groq": (
        RateLimiter(env_limit("GROQ_REQUESTS_PER_MINUTE", 15), 60),
        RateLimiter(env_limit("GROQ_REQUESTS_PER_DAY", 300), 86400),
    ),
    "gemini": (
        RateLimiter(env_limit("GEMINI_REQUESTS_PER_MINUTE", 5), 60),
        RateLimiter(env_limit("GEMINI_REQUESTS_PER_DAY", 30), 86400),
    ),
}
provider_lock = Lock()


def protected_provider_call(provider, function, **kwargs):
    minute, daily = provider_limiters[provider]
    with provider_lock:
        if not minute.allow():
            raise AILimitError(f"{provider} temporary provider request limit reached.")
        if not daily.allow():
            raise AILimitError(f"{provider} daily provider request limit reached.")
    return function(**kwargs)


# Optional client-level quota. Use only a verified ASGI client address;
# never read untrusted forwarded headers directly. Bounded in-memory storage.
client_address = ContextVar("briefready_client_address", default=None)
client_limiters = {}
client_lock = Lock()
MAX_CLIENTS = 2048


def allow_client():
    if not AI_REQUESTS_PER_CLIENT_PER_DAY:
        return True
    address = client_address.get()
    if not address:
        return True  # Global limits still apply.
    now = time.monotonic()
    with client_lock:
        limiter = client_limiters.get(address)
        if limiter is None:
            if len(client_limiters) >= MAX_CLIENTS:
                expired = [key for key, value in client_limiters.items()
                           if not value.timestamps or now - value.timestamps[-1] >= 86400]
                for key in expired:
                    del client_limiters[key]
            if len(client_limiters) >= MAX_CLIENTS:
                return False
            limiter = RateLimiter(AI_REQUESTS_PER_CLIENT_PER_DAY, 86400)
            client_limiters[address] = limiter
        return limiter.allow()


def protected_ai_call(function, request_text):
    if not ai_slots.acquire(blocking=False):
        raise AILimitError("AI engine is currently busy.")
    try:
        # A denied request never reaches either external provider.
        if not allow_client():
            raise AILimitError("Client AI usage limit reached.")
        if not ai_minute_limiter.allow():
            raise AILimitError("Temporary AI request limit reached.")
        if not ai_daily_limiter.allow():
            raise AILimitError("Daily application AI limit reached.")
        return function(request_text)
    finally:
        ai_slots.release()


class SecurityMiddleware:

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        peer = scope.get("client")
        token = client_address.set(peer[0] if peer else None)
        try:
            await self._handle(scope, receive, send)
        finally:
            client_address.reset(token)

    async def _handle(self, scope, receive, send):

        if scope["type"] != "http":

            await self.app(scope, receive, send)
            return

        async def secure_send(message):

            if message["type"] == "http.response.start":

                headers = list(
                    message.get("headers", [])
                )

                headers.extend([
                    (b"x-content-type-options", b"nosniff"),
                    (b"cache-control", b"no-store"),
                    (b"referrer-policy", b"no-referrer")
                ])

                message["headers"] = headers

            await send(message)

        if scope["method"] == "POST":

            if not post_limiter.allow():

                response = JSONResponse(
                    status_code=429,
                    content={
                        "detail": (
                            "Too many requests. "
                            "Please try again shortly."
                        )
                    },
                    headers={"Retry-After": "60"}
                )

                await response(
                    scope, receive, secure_send
                )
                return

            body = bytearray()

            while True:

                message = await receive()

                if message["type"] == "http.disconnect":
                    return

                chunk = message.get("body", b"")

                if len(body) + len(chunk) > MAX_BODY_BYTES:

                    response = JSONResponse(
                        status_code=413,
                        content={
                            "detail": "Request is too large."
                        }
                    )

                    await response(
                        scope, receive, secure_send
                    )
                    return

                body.extend(chunk)

                if not message.get("more_body", False):
                    break

            delivered = False

            async def replay():

                nonlocal delivered

                if not delivered:

                    delivered = True

                    return {
                        "type": "http.request",
                        "body": bytes(body),
                        "more_body": False
                    }

                return await receive()

            await self.app(
                scope, replay, secure_send
            )

        else:

            await self.app(
                scope, receive, secure_send
            )