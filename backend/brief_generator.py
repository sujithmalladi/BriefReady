from schemas import ScopeReport


def generate_brief(
    project_name: str,
    report: ScopeReport
) -> dict:

    confirmed = [
        item for item in report.requirements
        if item.status == "Confirmed"
    ]

    unclear = [
        item for item in report.requirements
        if item.status == "Unclear"
    ]

    missing = [
        item for item in report.requirements
        if item.status == "Missing"
    ]

    lines = [
        "PROJECT BRIEF",
        "=" * 40,
        f"Project: {project_name}",
        f"Completeness: {report.completeness_score}%",
        f"Readiness: {report.readiness_status}",
        "",
        "1. CONFIRMED REQUIREMENTS"
    ]

    if not confirmed:
        lines.append("No confirmed requirements yet.")

    for item in confirmed:
        lines.append(f"- {item.requirement}")

    lines.extend([
        "",
        "2. REQUIREMENTS NEEDING CLARIFICATION"
    ])

    for item in unclear:
        lines.append(f"- {item.requirement}: To be confirmed")

    lines.extend([
        "",
        "3. MISSING DECISIONS"
    ])

    for item in missing:
        lines.append(f"- {item.requirement}: To be confirmed")

    lines.extend([
        "",
        "4. CLIENT QUESTIONS"
    ])

    for question in report.questions:
        lines.append(
            f"- [{question.priority}] "
            f"{question.question}"
        )

    lines.extend([
        "",
        "5. CLARIFICATION HISTORY"
    ])

    for record in report.clarification_history:
        lines.append(
            f"- {record.question}: "
            f"{record.client_answer}"
        )

    # Only confirmed scope and functional
    # requirements enter the deliverables checklist.

    checklist = [
        {
            "id": item.id,
            "task": item.requirement,
            "completed": False
        }
        for item in confirmed
        if item.category in ["scope", "functional"]
    ]

    lines.extend([
        "",
        "6. DELIVERABLES CHECKLIST"
    ])

    for task in checklist:
        lines.append(f"[ ] {task['task']}")

    questions_text = "\n".join(
        f"{index}. [{question.priority}] "
        f"{question.question}"
        for index, question in enumerate(
            report.questions,
            start=1
        )
    )

    return {
        "brief": "\n".join(lines),
        "checklist": checklist,
        "questions_text": questions_text
    }