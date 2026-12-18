#!/usr/bin/env python3
"""Offline ScopeRadar risk-readiness benchmark; no AI/API calls are made."""
from __future__ import annotations
import argparse
import csv
import hashlib
import json
import sys
from pathlib import Path

GATE_ORDER = {
    "Insufficient information": 0,
    "Blocked": 1,
    "Review required": 2,
    "Ready for human review": 3,
}
REQUIRED_HASH_FILES = ("schemas.py", "scope_radar.py", "domain_templates.py", "risk_readiness.py")


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def compare_readiness(a, b):
    """Return the system's more-ready case using gate first, then weighted score."""
    ga, gb = GATE_ORDER[a["gate"]], GATE_ORDER[b["gate"]]
    if ga > gb:
        return a["case_id"]
    if gb > ga:
        return b["case_id"]
    sa = a["weighted_readiness"]
    sb = b["weighted_readiness"]
    sa = -1 if sa is None else float(sa)
    sb = -1 if sb is None else float(sb)
    if sa > sb:
        return a["case_id"]
    if sb > sa:
        return b["case_id"]
    return "Tie"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--backend", required=True, help="Path to BriefReady backend directory")
    parser.add_argument("--cases", required=True, help="Path to risk_cases.json")
    parser.add_argument("--out", required=True, help="Output directory")
    args = parser.parse_args()

    backend = Path(args.backend).resolve()
    cases_path = Path(args.cases).resolve()
    out = Path(args.out).resolve()
    script_dir = Path(__file__).resolve().parent
    expected_path = script_dir / "r3_expected_hashes.json"

    if not backend.is_dir():
        raise SystemExit(f"Backend directory not found: {backend}")
    if not cases_path.is_file():
        raise SystemExit(f"Risk case file not found: {cases_path}")
    if not expected_path.is_file():
        raise SystemExit(f"Expected-hash file not found: {expected_path}")

    expected = json.loads(expected_path.read_text(encoding="utf-8"))
    mismatches = []
    for name in REQUIRED_HASH_FILES:
        path = backend / name
        if not path.is_file():
            mismatches.append(f"{name}: missing")
            continue
        actual = sha256(path)
        if actual != expected.get(name):
            mismatches.append(f"{name}: expected {expected.get(name)}, got {actual}")
    if mismatches:
        print("Round 3 source verification failed; no benchmark was run.")
        for item in mismatches:
            print(" -", item)
        raise SystemExit(2)

    sys.path.insert(0, str(backend))
    from schemas import ReviewedRequirement, ClientQuestion
    from scope_radar import build_scope_report

    dataset = json.loads(cases_path.read_text(encoding="utf-8"))
    cases = dataset.get("cases", [])
    outputs = []
    case_index = {}
    precedence_total = 0
    precedence_pass = 0

    for case in cases:
        requirements = [
            ReviewedRequirement(
                id=item["id"], category=item["category"],
                requirement=item["text"], status=item["status"],
                reason="Synthetic risk-readiness benchmark fixture"
            )
            for item in case.get("requirements", [])
        ]
        questions = [
            ClientQuestion(
                id=f"Q-{item['id']}", requirement_id=item["id"],
                question=f"Resolve the {item['id']} decision", priority=item["priority"],
                critical=item["critical"], reason="Synthetic benchmark fixture"
            )
            for item in case.get("questions", [])
        ]
        rejected = []
        if case.get("rejected"):
            rejected.append(ReviewedRequirement(
                id=f"{case['id']}-excluded", category="other",
                requirement="Excluded AI candidate", status="Unclear",
                reason="Synthetic excluded candidate; audit-only"
            ))

        report = build_scope_report(requirements, questions, rejected)
        risk = report.risk_assessment
        order = [q.requirement_id for q in report.questions]
        positions = {key: idx for idx, key in enumerate(order)}
        case_precedence = []
        for before, after in case.get("draft_precedence", []):
            precedence_total += 1
            passed = before in positions and after in positions and positions[before] < positions[after]
            precedence_pass += int(passed)
            case_precedence.append({"before": before, "after": after, "passed": passed})
        q_risks = []
        for q in report.questions:
            q_risks.append({
                "requirement_id": q.requirement_id,
                "priority": q.priority,
                "critical": q.critical,
                "impact": q.risk.impact,
                "dependency": q.risk.dependency,
                "urgency": q.risk.urgency,
                "score": q.risk.score,
                "affected_categories": q.risk.affected_categories,
            })
        row = {
            "case_id": case["id"],
            "scenario": case["scenario"],
            "raw_completeness": report.completeness_score,
            "weighted_readiness": risk.weighted_readiness,
            "tracked_weight": risk.tracked_weight,
            "risk_level": risk.level,
            "gate": risk.gate,
            "critical_blocker_count": len(report.critical_blockers),
            "question_order": order,
            "question_risk": q_risks,
            "gate_reasons": risk.gate_reasons,
            "draft_gate": case.get("draft_gate"),
            "draft_gate_match_not_accuracy": risk.gate == case.get("draft_gate"),
            "draft_precedence": case_precedence,
        }
        outputs.append(row)
        case_index[case["id"]] = row

    pairs = []
    pair_matches = 0
    for pair in dataset.get("draft_readiness_pairs", []):
        a = case_index[pair["more_ready"]]
        b = case_index[pair["less_ready"]]
        prediction = compare_readiness(a, b)
        passed = prediction == pair["more_ready"]
        pair_matches += int(passed)
        pairs.append({
            "case_a": pair["more_ready"],
            "case_b": pair["less_ready"],
            "system_more_ready_or_tie": prediction,
            "case_a_gate": a["gate"],
            "case_b_gate": b["gate"],
            "case_a_weighted_readiness": a["weighted_readiness"],
            "case_b_weighted_readiness": b["weighted_readiness"],
            "draft_pair_match_not_accuracy": passed,
            "draft_reason": pair.get("reason", ""),
        })

    out.mkdir(parents=True, exist_ok=True)
    with (out / "risk_system_outputs.csv").open("w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=[
            "case_id", "scenario", "raw_completeness", "weighted_readiness", "tracked_weight",
            "risk_level", "gate", "critical_blocker_count", "question_order", "question_risk",
            "gate_reasons", "draft_gate", "draft_gate_match_not_accuracy", "draft_precedence"
        ])
        writer.writeheader()
        for row in outputs:
            writer.writerow({k: json.dumps(row[k], ensure_ascii=False) if isinstance(row[k], (list, dict)) else row[k] for k in writer.fieldnames})

    with (out / "risk_pair_predictions.csv").open("w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=list(pairs[0].keys()) if pairs else ["case_a", "case_b"])
        writer.writeheader()
        writer.writerows(pairs)

    summary = {
        "case_count": len(outputs),
        "draft_gate_matches": sum(bool(x["draft_gate_match_not_accuracy"]) for x in outputs),
        "draft_gate_match_rate_not_accuracy": round(sum(bool(x["draft_gate_match_not_accuracy"]) for x in outputs) / len(outputs), 4) if outputs else None,
        "dependency_precedence_pairs": precedence_total,
        "dependency_precedence_passes": precedence_pass,
        "draft_readiness_pairs": len(pairs),
        "draft_readiness_pair_matches": pair_matches,
        "dataset_review_status": dataset.get("review_status", "unspecified"),
        "external_api_calls": 0,
        "note": "Synthetic functional consistency check only. Draft labels are not independent ground truth and must not be reported as validated accuracy.",
    }
    (out / "risk_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")

    review_src = script_dir / "risk_review_sheet.csv"
    if review_src.is_file():
        with review_src.open(encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)
            rows = list(reader)
            fields = reader.fieldnames or []
        for row in rows:
            for col in ("reviewer_gate", "reviewer_precedence_pairs", "reviewer_notes"):
                if col in row:
                    row[col] = ""
        with (out / "risk_review_sheet_blind.csv").open("w", newline="", encoding="utf-8-sig") as f:
            writer = csv.DictWriter(f, fieldnames=fields)
            writer.writeheader()
            writer.writerows(rows)

    pair_review_rows = []
    for pair in dataset.get("draft_readiness_pairs", []):
        pair_review_rows.append({
            "case_a": pair["more_ready"],
            "case_a_scenario": case_index[pair["more_ready"]]["scenario"],
            "case_b": pair["less_ready"],
            "case_b_scenario": case_index[pair["less_ready"]]["scenario"],
            "reviewer_more_ready_or_tie": "",
            "reviewer_reason": "",
        })
    with (out / "risk_pair_review_blind.csv").open("w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=list(pair_review_rows[0].keys()) if pair_review_rows else ["case_a", "case_b"])
        writer.writeheader()
        writer.writerows(pair_review_rows)

    print(f"Source hashes: verified ({', '.join(REQUIRED_HASH_FILES)})")
    print(f"Cases: {len(outputs)}")
    print(f"Draft gate matches (not accuracy): {summary['draft_gate_matches']}/{len(outputs)}")
    print(f"Dependency precedence checks: {precedence_pass}/{precedence_total}")
    print(f"Draft readiness-pair matches (not accuracy): {pair_matches}/{len(pairs)}")
    print("External API calls: 0")
    print(f"Results: {out}")


if __name__ == "__main__":
    main()
