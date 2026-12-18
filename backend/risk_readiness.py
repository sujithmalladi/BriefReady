"""Transparent, deterministic planning heuristics; not calibrated project risk.

No provider calls, scope edits or automatic approvals. Existing priority labels
and critical flags are retained; rank within critical/noncritical groups by P.
"""
from schemas import QuestionRisk, RiskAssessment, WeightedCategory

WEIGHTS = {'scope':25, 'functional':20, 'budget':15, 'deadline':15,
           'acceptance':10, 'responsibility':10, 'design':5}
LABELS = {'scope':'Scope and constraints', 'functional':'Functional and other requirements',
          'budget':'Budget', 'deadline':'Delivery timeline', 'acceptance':'Acceptance criteria',
          'responsibility':'Responsibilities', 'design':'Design'}
# The seven committed weights remain fixed; the two extra schema categories
# are explicitly grouped rather than silently dropped from readiness.
ALIASES = {'constraint':'scope', 'other':'functional'}
IMPACT = {'scope':5, 'functional':4, 'budget':5, 'deadline':5,
          'acceptance':4, 'responsibility':3, 'design':2}
URGENCY = {'High':5, 'Medium':3, 'Low':1}
# Direct downstream planning relationships, not inferred task-level dependencies.
DEPENDENCIES = {
    'scope': ('functional','budget','deadline','acceptance','responsibility','design'),
    'functional': ('budget','deadline','acceptance'),
    'budget': ('deadline',),
    'deadline': (),
    'acceptance': (),
    'responsibility': ('deadline','design'),
    'design': ('acceptance',),
}


def category_key(category):
    key = ALIASES.get(category, category)
    return key if key in WEIGHTS else 'functional'


def refresh_risk_assessment(report):
    """Recompute from current tracked scope. Safe to run repeatedly."""
    counts = {key: {'Confirmed':0, 'Unclear':0, 'Missing':0} for key in WEIGHTS}
    items = {r.id:r for r in report.requirements}
    for item in report.requirements:
        counts[category_key(item.category)][item.status] += 1
    tracked_weight = sum(WEIGHTS[key] for key, c in counts.items() if sum(c.values()))
    categories = []
    weighted_sum = 0.0
    for key, weight in WEIGHTS.items():
        c = counts[key]
        total = sum(c.values())
        fraction = c['Confirmed'] / total if total else 0.0
        weighted_sum += weight * fraction
        categories.append(WeightedCategory(key=key, label=LABELS[key], weight=weight,
            confirmed=c['Confirmed'], unclear=c['Unclear'], missing=c['Missing'], total=total,
            confirmed_fraction=round(fraction, 6),
            contribution=round(100 * weight * fraction / tracked_weight, 2) if tracked_weight else 0.0))
    weighted = round(100 * weighted_sum / tracked_weight, 2) if tracked_weight else None
    for q in report.questions:
        item = items.get(q.requirement_id)
        key = category_key(item.category) if item else 'functional'
        affected = [k for k in DEPENDENCIES[key] if counts[k]['Unclear'] + counts[k]['Missing'] > 0]
        impact = IMPACT[key]
        dependency = min(5, 1 + len(affected))
        urgency = min(5, URGENCY[q.priority] + int(item is not None and item.status == 'Missing'))
        score = round(.5 * impact + .3 * dependency + .2 * urgency, 2)
        reason = (f'Impact {impact}/5 from {LABELS[key].lower()}; dependency {dependency}/5 '
                  f'from {len(affected)} unresolved downstream planning group(s); urgency {urgency}/5 '
                  f'from {q.priority.lower()} priority' + (' and a missing decision.' if item and item.status == 'Missing' else '.'))
        q.risk = QuestionRisk(impact=impact, dependency=dependency, urgency=urgency, score=score,
                              affected_categories=affected, reason=reason)
    report.questions = sorted(report.questions, key=lambda q: (not q.critical, -q.risk.score, -URGENCY[q.priority], q.id))
    blockers = [q.question for q in report.questions if q.critical]
    report.critical_blockers = blockers
    unresolved = any(r.status != 'Confirmed' for r in report.requirements)
    reasons = []
    if blockers:
        reasons.append(f'{len(blockers)} critical clarification(s) must be resolved, regardless of score.')
    if unresolved:
        reasons.append('Unclear or missing requirements still need review.')
    if report.rejected_suggestions:
        reasons.append('Excluded AI candidates need an omission check against the original request.')
    if tracked_weight < 100:
        reasons.append(f'Only {tracked_weight}% of the category weight is tracked; untracked categories are not verified.')
    if not items:
        gate = 'Insufficient information'
        level = 'Insufficient information'
    elif blockers:
        gate, level = 'Blocked', 'High'
    elif unresolved or report.questions or report.rejected_suggestions or tracked_weight < 100:
        gate = 'Review required'
        level = 'High' if weighted < 50 else 'Moderate'
    else:
        gate, level = 'Ready for human review', 'Low'
    report.risk_assessment = RiskAssessment(weighted_readiness=weighted, tracked_weight=tracked_weight,
        categories=categories, level=level, gate=gate, gate_reasons=reasons)
    return report
