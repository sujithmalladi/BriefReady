from typing import Literal
from pydantic import BaseModel, Field
from pydantic import PrivateAttr


class ProjectRequest(BaseModel):
    request_text: str = Field(
        min_length=10,
        max_length=10000
    )


class RequirementCandidate(BaseModel):
    category: Literal[
        "scope",
        "functional",
        "design",
        "budget",
        "deadline",
        "responsibility",
        "acceptance",
        "constraint",
        "other"
    ]

    requirement: str
    evidence: str

    suggested_status: Literal[
        "Explicit",
        "Unclear"
    ]

    reason: str


class ExtractionResult(BaseModel):
    project_name: str

    project_type: Literal[
        "website",
        "mobile_app",
        "ai_ml",
        "other",
        "unknown"
    ]

    _provider: str | None = PrivateAttr(default=None)
    _model: str | None = PrivateAttr(default=None)

    requirements: list[RequirementCandidate]

class SemanticVerification(BaseModel):
    verdict: Literal["entailed", "contradiction", "unsupported", "uncertain", "unavailable"]
    method: Literal["exact", "rules", "nli"]
    reason: str
    score: float | None = Field(default=None, ge=0, le=1)


class ReviewedRequirement(BaseModel):
    id: str
    category: str
    requirement: str

    status: Literal[
        "Confirmed",
        "Unclear",
        "Missing"
    ]

    evidence_source: Literal[
        "original",
        "client_answer"
    ] = "original"

    evidence: str | None = None
    source_start: int | None = None
    source_end: int | None = None

    reason: str
    candidate_text: str | None = None
    semantic_verification: SemanticVerification | None = None

    # Relevance context only; never original requirement evidence.
    context_quote: str | None = None

class QuestionRisk(BaseModel):
    impact: int = Field(ge=1, le=5)
    dependency: int = Field(ge=1, le=5)
    urgency: int = Field(ge=1, le=5)
    score: float = Field(ge=1, le=5)
    affected_categories: list[str] = Field(default_factory=list)
    reason: str


class WeightedCategory(BaseModel):
    key: str
    label: str
    weight: int
    confirmed: int
    unclear: int
    missing: int
    total: int
    confirmed_fraction: float
    contribution: float


class RiskAssessment(BaseModel):
    weighted_readiness: float | None = None
    tracked_weight: int
    categories: list[WeightedCategory]
    level: Literal["High", "Moderate", "Low", "Insufficient information"]
    gate: Literal["Blocked", "Review required", "Ready for human review", "Insufficient information"]
    gate_reasons: list[str]
    method: str = "category-weights-v1"


class ClientQuestion(BaseModel):
    id: str
    requirement_id: str
    question: str

    priority: Literal[
        "High",
        "Medium",
        "Low"
    ]

    reason: str
    critical: bool = False
    risk: QuestionRisk | None = None


class AnswerReview(BaseModel):
    status: Literal["passed", "review", "blocked"]
    reason: str
    follow_up: str | None = None
    conflicts: list[str] = Field(default_factory=list)
    affected_categories: list[str] = Field(default_factory=list)
    method: str = "bounded-rules-v1"


class ClarificationRecord(BaseModel):
    requirement_id: str
    question_id: str
    question: str
    previous_requirement: str
    previous_status: str
    previous_evidence: str | None = None
    previous_evidence_source: str
    client_answer: str
    approved: bool
    answer_review: AnswerReview | None = None

class ScopeReport(BaseModel):
    requirements: list[ReviewedRequirement]
    questions: list[ClientQuestion]

    clarification_history: list[ClarificationRecord] = Field(
        default_factory=list
    )

    # Unsupported AI candidates are kept for audit, not scored as scope.
    rejected_suggestions: list[ReviewedRequirement] = Field(default_factory=list)

    confirmed_count: int
    unclear_count: int
    missing_count: int

    completeness_score: float

    critical_blockers: list[str]
    readiness_status: str
    risk_assessment: RiskAssessment | None = None


class ClarificationInput(BaseModel):
    question_id: str

    answer: str = Field(
        min_length=1,
        max_length=3000
    )

    approved: bool = False

class ClarificationBatchInput(BaseModel):
    answers: list[ClarificationInput] = Field(min_length=2, max_length=5)


class ManualEvidenceInput(BaseModel):
    evidence: str = Field(
        min_length=2,
        max_length=3000
    )

    category: Literal[
        "scope",
        "functional",
        "design",
        "budget",
        "deadline",
        "responsibility",
        "acceptance",
        "constraint",
        "other"
    ]

    status: Literal[
        "Confirmed",
        "Unclear"
    ]

    approved: bool = False