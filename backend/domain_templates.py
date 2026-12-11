GENERAL_DECISIONS = [
    {
        "key": "budget",
        "label": "Project budget",
        "category": "budget",
        "match_category": True,
        "pattern": r"\b(budget|affordable|cost|price|rupees|INR)\b|₹",
        "question": "What is your maximum project budget?",
        "priority": "High",
        "reason": "Budget influences project scope and resources."
    },
    {
        "key": "deadline",
        "label": "Delivery deadline",
        "category": "deadline",
        "match_category": True,
        "pattern": r"\b(deadline|launch date|quickly|ASAP|delivery date|weeks?|days?)\b",
        "question": "What is your expected delivery or launch date?",
        "priority": "High",
        "reason": "The deadline determines development scheduling."
    },
    {
        "key": "scope",
        "label": "Project objective",
        "category": "scope",
        "match_category": True,
        "pattern": r"\b(website|application|app|platform|software|system)\b",
        "question": "What is the main objective of the project?",
        "priority": "High",
        "reason": "A clear objective defines the project scope."
    },
    {
        "key": "features",
        "label": "Functional requirements",
        "category": "functional",
        "match_category": True,
        "pattern": r"\b(features?|functionality)\b",
        "question": "What are the essential features the product must support?",
        "priority": "High",
        "reason": "Core features influence implementation effort."
    },
    {
        "key": "acceptance",
        "label": "Acceptance criteria",
        "category": "acceptance",
        "match_category": True,
        "pattern": r"\b(acceptance criteria|definition of done|success criteria|completion criteria)\b",
        "question": "What conditions must be satisfied before you approve the completed project?",
        "priority": "High",
        "reason": "Acceptance criteria define successful completion."
    }
]


WEBSITE_DECISIONS = [
    {
        "key": "pages",
        "label": "Website pages and navigation",
        "category": "scope",
        "match_category": False,
        "pattern": r"\b(\d+\s*pages?|single.page|page list|number of pages|navigation structure)\b",
        "question": "Which pages and navigation sections should the website include?",
        "priority": "Medium",
        "reason": "Page requirements influence deliverables."
    },
    {
        "key": "content",
        "label": "Content responsibility",
        "category": "responsibility",
        "match_category": False,
        "pattern": r"\b(provide|supply|prepare|send|write)\b[^.!?\n]{0,50}\b(content|images|photos|text|menu)\b|\bcontent\b[^.!?\n]{0,40}\b(provided|supplied|responsibility)\b",
        "question": "Who will provide the website content, images and branding assets?",
        "priority": "Medium",
        "reason": "Content ownership affects responsibilities and delivery."
    },
    {
        "key": "design",
        "label": "Design preferences",
        "category": "design",
        "match_category": True,
        "pattern": r"\b(modern|design|theme|colou?r scheme|branding)\b",
        "question": "Do you have preferred colours, design guidelines or reference websites?",
        "priority": "Low",
        "reason": "Specific design preferences reduce subjective interpretations."
    }
]


BOOKING_DECISION = {
    "key": "booking_approval",
    "label": "Booking approval workflow",
    "category": "functional",
    "match_category": False,
    "pattern": r"\b(manual(?:ly)? approv\w*|automatic(?:ally)? confirm\w*|instant confirmation|staff approval|manual confirmation)\b",
    "question": "Should bookings be confirmed automatically or approved manually by staff?",
    "priority": "High",
    "reason": "Booking approval changes the required implementation."
}


def get_decisions(project_type, request_text):

    import re

    decisions = list(GENERAL_DECISIONS)

    if project_type == "website":

        decisions.extend(WEBSITE_DECISIONS)

        # Include booking questions only when relevant.
        if re.search(
            r"\b(bookings?|reservations?|book tables|table booking)\b",
            request_text,
            re.IGNORECASE
        ):
            decisions.append(BOOKING_DECISION)

    return decisions