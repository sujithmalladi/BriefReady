"""Opt-in live pipeline smoke check. Importing this module makes no API calls."""


def main():
    from ai_engine import extract_requirements
    from evidence_guard import verify_requirements
    from scope_radar import analyse_scope


    request_text = (
        "Build a modern restaurant website. "
        "Customers should be able to view the menu "
        "and book tables. I need it quickly and "
        "within a reasonable budget."
    )


    print("Extracting requirements using AI...")

    extraction = extract_requirements(request_text)


    print("Verifying requirements using EvidenceGuard...")

    reviewed = verify_requirements(
        request_text,
        extraction
    )


    print("Identifying missing decisions using ScopeRadar...")

    report = analyse_scope(
        request_text,
        extraction.project_type,
        reviewed
    )


    print("\nPROJECT:", extraction.project_name)

    print("\nFINAL STRUCTURED RESULT")

    print(report.model_dump_json(indent=2))


if __name__ == "__main__":
    main()
