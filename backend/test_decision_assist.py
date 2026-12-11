from decision_assist import (
    generate_answer_suggestions,
    generate_contextual_gaps
)


original_request = (
    "Develop a fitness tracking mobile application "
    "with workout logging, calorie tracking and "
    "daily step monitoring. The application should "
    "be affordable and user-friendly."
)


confirmed_requirements = [
    "Fitness tracking mobile application",
    "Workout logging",
    "Calorie tracking",
    "Daily step monitoring"
]


existing_questions = [
    "What is your maximum project budget?",
    "What is your expected delivery or launch date?",
    "What are your acceptance criteria?"
]


print("\n" + "=" * 60)

print("TEST 1 - CONTEXTUAL GAP DETECTION")

print("=" * 60)


try:

    gaps = generate_contextual_gaps(

        original_text=original_request,

        project_type="mobile application",

        confirmed_requirements=confirmed_requirements,

        existing_questions=existing_questions
    )

    print(
        gaps.model_dump_json(indent=2)
    )

except Exception as error:

    print("Contextual gap detection failed.")

    print("Error type:", type(error).__name__)


print("\n" + "=" * 60)

print("TEST 2 - AI ANSWER SUGGESTIONS")

print("=" * 60)


try:

    suggestions = generate_answer_suggestions(

        original_text=original_request,

        question=(
            "How should the application "
            "track users' daily steps?"
        ),

        confirmed_requirements=confirmed_requirements
    )

    print(
        suggestions.model_dump_json(indent=2)
    )

except Exception as error:

    print("Answer suggestion generation failed.")

    print("Error type:", type(error).__name__)    

print("\nTesting completed.")