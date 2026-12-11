import secrets
import re
import time
from threading import Lock
from schemas import ManualEvidenceInput
from manual_evidence import add_manual_evidence
import logging

from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from security import (
    SecurityMiddleware,
    protected_ai_call,
    AILimitError,
    MAX_SUGGESTIONS_PER_SESSION
)
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from schemas import (
    ProjectRequest,
    ClarificationInput
)

from ai_engine import extract_requirements
from evidence_guard import verify_requirements
from scope_radar import analyse_scope, merge_contextual_gaps
from decision_assist import generate_contextual_gaps, generate_answer_suggestions
from clarify_loop import apply_clarification
from brief_generator import generate_brief
from manual_engine import manual_extraction


app = FastAPI(
    title="BriefReady API",
    description="AI Requirement Clarification Platform",
    version="1.0.0"
)
app.add_middleware(SecurityMiddleware)

logger = logging.getLogger("briefready")

# Temporary in-memory session storage.
sessions = {}
session_lock = Lock()

SESSION_TTL = 3600
MAX_SESSIONS = 100
MAX_CACHED_SUGGESTIONS = 16


class AnalyseInput(ProjectRequest):
    manual_mode: bool = False


class SuggestionInput(BaseModel):
    question_id: str = Field(min_length=1, max_length=200)


# Known editable placeholders used by decision assistance.
ANSWER_PLACEHOLDER = re.compile(
    r"\[\s*(?:amount|currency|target date|date|duration|"
    r"number of days|number of weeks|budget|deadline)\s*\]",
    re.IGNORECASE
)


def session_unavailable():
    """Expired, evicted or restarted sessions are indistinguishable."""
    return HTTPException(
        status_code=404,
        detail={
            "code": "SESSION_UNAVAILABLE",
            "message": "Analysis session expired or was not found."
        },
    )


def cleanup_sessions():

    now = time.monotonic()

    expired = [
        session_id
        for session_id, session in sessions.items()
        if now - session["updated_at"] >= SESSION_TTL
    ]

    for session_id in expired:
        del sessions[session_id]


def build_response(session_id, session):

    generated = generate_brief(
        session["project_name"],
        session["report"]
    )

    return {
        "session_id": session_id,
        "project_name": session["project_name"],
        "project_type": session["project_type"],
        "original_text": session["original_text"],
        "mode": session["mode"],
        "provider": session.get("provider"),
        "model": session.get("model"),
        "notice": session["notice"],
        "report": session["report"].model_dump(),
        **generated
    }


@app.get("/")
def home():

    return {
        "project": "BriefReady",
        "team": "TechTitans",
        "message": "Welcome to BriefReady API",
        "status": "running"
    }


@app.get("/health")
def health_check():

    return {
        "status": "healthy"
    }


@app.post("/analyse")
def analyse_project(data: AnalyseInput):

    original_text = data.request_text

    if len(original_text.strip()) < 10:
        raise HTTPException(
            status_code=400,
            detail="Enter a valid project request."
        )

    mode = "AI"
    notice = None

    if data.manual_mode:

        extraction = manual_extraction(
            original_text
        )

        mode = "Manual"

        notice = (
            "Rule-only mode. "
            "No AI analysis was performed."
        )
    else:

        try:

            extraction = protected_ai_call(
                extract_requirements,
                original_text
            )

        except AILimitError as error:

            extraction = manual_extraction(
                original_text
            )

            mode = "Manual"

            notice = (
                str(error)
                + " Using rule-only analysis. "
                + "Human review is required."
            )

        except Exception as error:

            logger.warning(
                "AI extraction failed: %s",
                type(error).__name__
            )

            extraction = manual_extraction(
                original_text
            )

            mode = "Manual"

            notice = (
                "AI analysis is currently unavailable. "
                "Using limited rule-only analysis. "
                "Human review is required."
            )

    reviewed = verify_requirements(
        original_text,
        extraction
    )

    report = analyse_scope(
        original_text,
        extraction.project_type,
        reviewed
    )

    # Contextual questions are an optional second, protected AI call.
    # Rule-only mode never invokes either external provider.
    if mode == "AI":
        try:
            confirmed = [
                item.requirement for item in report.requirements
                if item.status == "Confirmed"
            ]
            existing = [question.question for question in report.questions]

            # Use the same protected_ai_call signature as extraction.
            gaps = protected_ai_call(
                lambda text: generate_contextual_gaps(
                    text, extraction.project_type, confirmed, existing
                ),
                original_text
            )
            report = merge_contextual_gaps(
                report, original_text, gaps.gaps
            )
        except AILimitError:
            notice = (
                "AI extraction completed. Contextual gap detection "
                "was skipped due to AI usage limits. "
                "Rule-based clarification questions remain available."
            )
        except Exception as error:
            logger.warning(
                "Contextual gap detection failed: %s", type(error).__name__
            )
            notice = (
                "AI extraction completed. Contextual gap detection "
                "is unavailable. Rule-based clarification questions "
                "remain available."
            )

    if report.rejected_suggestions:
        rejected_notice = (
            f"{len(report.rejected_suggestions)} unsupported AI "
            "extraction(s) excluded from actionable scope. "
            "Review the original request for omissions."
        )
        notice = f"{notice} {rejected_notice}" if notice else rejected_notice

    session_id = secrets.token_urlsafe(24)

    session = {
        "project_name": extraction.project_name,
        "project_type": extraction.project_type,
        "original_text": original_text,
        "mode": mode,
        "provider": extraction._provider if mode == "AI" else None,
        "model": extraction._model if mode == "AI" else None,
        "notice": notice,
        "report": report,
        "suggestion_cache": {},
        "suggestion_attempts": 0,
        "updated_at": time.monotonic()
    }

    with session_lock:

        cleanup_sessions()

        if len(sessions) >= MAX_SESSIONS:

            oldest = min(
                sessions,
                key=lambda key: sessions[key]["updated_at"]
            )

            del sessions[oldest]

        sessions[session_id] = session

        return build_response(
            session_id,
            session
        )


@app.post("/suggestions/{session_id}")
def suggest_answers(session_id: str, data: SuggestionInput):
    # Take a snapshot, then release the lock before calling external AI.
    with session_lock:
        cleanup_sessions()
        session = sessions.get(session_id)

        if session is None:
            raise session_unavailable()

        if session["mode"] != "AI":
            raise HTTPException(
                status_code=400,
                detail="AI suggestions are unavailable in rule-only mode."
            )

        report = session["report"]
        question = next(
            (q for q in report.questions if q.id == data.question_id),
            None
        )

        if question is None:
            raise HTTPException(
                status_code=404,
                detail="Question was not found or has already been resolved."
            )

        target = next(
            (r for r in report.requirements if r.id == question.requirement_id),
            None
        )
        if target is None or target.status == "Confirmed":
            raise HTTPException(
                status_code=409,
                detail="This question is no longer available."
            )

        # Only valid unresolved questions in this session can use the cache.
        cache = session["suggestion_cache"]
        if question.id in cache:
            session["updated_at"] = time.monotonic()
            return {**cache[question.id], "cached": True}

        # Cached responses bypass this budget. Count uncached attempts,
        # including failures, to prevent repeated expensive requests.
        if session.get("suggestion_attempts", 0) >= MAX_SUGGESTIONS_PER_SESSION:
            raise HTTPException(status_code=429, detail="AI suggestion limit reached for this project. You can still enter answers manually.")
        session["suggestion_attempts"] = session.get("suggestion_attempts", 0) + 1

        original_text = session["original_text"]
        confirmed = [
            r.requirement for r in report.requirements
            if r.status == "Confirmed"
        ]

    try:
        suggestions = protected_ai_call(
            lambda text: generate_answer_suggestions(
                text, question.question, confirmed
            ),
            original_text
        )
    except AILimitError as error:
        raise HTTPException(status_code=429, detail=str(error)) from None
    except Exception as error:
        logger.warning(
            "Answer suggestion generation failed: %s", type(error).__name__
        )
        raise HTTPException(
            status_code=503,
            detail="AI suggestions are unavailable. Please enter an answer manually."
        ) from None

    # Reject stale suggestions if a clarification was applied while AI ran.
    with session_lock:
        cleanup_sessions()
        current = sessions.get(session_id)
        if current is None:
            raise session_unavailable()
        if current["report"] is not report:
            raise HTTPException(
                status_code=409,
                detail="The report changed. Select the current question and try again."
            )
        # Cache only successful results from the unchanged report.
        # Never store failures or reuse a result across sessions.
        payload = {
            "question_id": question.id,
            **suggestions.model_dump()
        }
        cache = current["suggestion_cache"]
        if question.id in cache:
            current["updated_at"] = time.monotonic()
            return {**cache[question.id], "cached": True}
        if len(cache) >= MAX_CACHED_SUGGESTIONS:
            del cache[next(iter(cache))]
        cache[question.id] = payload
        current["updated_at"] = time.monotonic()

        # Suggestions are advisory. No scope, score or history is modified.
        return {**payload, "cached": False}


@app.post("/clarify/{session_id}")
def clarify_project(
    session_id: str,
    data: ClarificationInput
):

    with session_lock:

        cleanup_sessions()

        session = sessions.get(session_id)

        if session is None:

            raise session_unavailable()

        if data.approved and ANSWER_PLACEHOLDER.search(data.answer):
            raise HTTPException(
                status_code=400,
                detail="Replace answer placeholders with the client's actual decision before approving."
            )

        try:

            updated_report = apply_clarification(
                session["report"],
                data
            )

        except ValueError as error:

            raise HTTPException(
                status_code=400,
                detail=str(error)
            )

        session["report"] = updated_report
        # Confirmed context changed; invalidate all cached suggestions.
        session["suggestion_cache"].clear()
        session["updated_at"] = time.monotonic()

        return build_response(
            session_id,
            session
        )


@app.get("/session/{session_id}")
def get_session(session_id: str):

    with session_lock:

        cleanup_sessions()

        session = sessions.get(session_id)

        if session is None:

            raise session_unavailable()

        return build_response(
            session_id,
            session
        )

@app.post("/manual-evidence/{session_id}")
def submit_manual_evidence(
    session_id: str,
    data: ManualEvidenceInput
):

    with session_lock:

        cleanup_sessions()

        session = sessions.get(session_id)

        if session is None:
            raise session_unavailable()

        if session["mode"] != "Manual":
            raise HTTPException(
                status_code=400,
                detail=(
                    "Manual evidence selection is "
                    "available in rule-only mode."
                )
            )

        try:

            updated_report = add_manual_evidence(
                session["original_text"],
                session["project_type"],
                session["report"],
                data
            )

        except ValueError as error:

            raise HTTPException(
                status_code=400,
                detail=str(error)
            )

        session["report"] = updated_report
        # Confirmed context changed; invalidate all cached suggestions.
        session["suggestion_cache"].clear()
        session["updated_at"] = time.monotonic()

        return build_response(
            session_id,
            session
        )



@app.exception_handler(RequestValidationError)
async def validation_error_handler(
    request,
    exception
):

    return JSONResponse(
        status_code=422,
        content={
            "detail": (
                "Invalid input. Check the required "
                "fields and input length limits."
            )
        }
    )


@app.exception_handler(Exception)
async def unexpected_error_handler(
    request,
    exception
):

    logger.error(
        "Unexpected application error: %s",
        type(exception).__name__
    )

    return JSONResponse(
        status_code=500,
        headers={"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer"},
        content={
            "detail": (
                "An unexpected error occurred. "
                "Please try again."
            )
        }
    )
