from security import (
    RateLimiter,
    protected_ai_call,
    ai_slots,
    AILimitError
)


print("\nBRIEFREADY - SECURITY TESTS\n")


# Test 1: Normal requests are permitted.

limiter = RateLimiter(3, 60)

assert limiter.allow()
assert limiter.allow()
assert limiter.allow()

print("Test 1: Normal requests allowed - PASS")


# Test 2: Excessive requests are blocked.

assert not limiter.allow()

print("Test 2: Excessive requests blocked - PASS")


# Test 3: Independent rate limiters.

second_limiter = RateLimiter(2, 60)

assert second_limiter.allow()

print("Test 3: Independent limiter - PASS")


# Test 4: Concurrent AI call protection.

ai_slots.acquire()

try:

    protected_ai_call(
        lambda text: text,
        "Synthetic request"
    )

except AILimitError:

    print("Test 4: Concurrent AI call blocked - PASS")

else:

    raise AssertionError(
        "Concurrent request was not blocked."
    )

finally:

    ai_slots.release()


# Test 5: AI processing works after release.

result = protected_ai_call(
    lambda text: "Success",
    "Synthetic request"
)

assert result == "Success"

print("Test 5: Processing restored - PASS")


print("\nAll security tests passed!")