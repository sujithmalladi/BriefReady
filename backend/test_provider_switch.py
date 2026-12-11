from unittest.mock import patch

from ai_engine import extract_requirements
from schemas import ExtractionResult


sample = ExtractionResult(
    project_name="Test Website",
    project_type="website",
    requirements=[]
)

sample._provider = "Groq"
sample._model = "openai/gpt-oss-20b"


with patch.dict(
    "os.environ",
    {"AI_PRIMARY_PROVIDER": "gemini"}
):

    with patch(
        "ai_engine.extract_with_gemini",
        side_effect=RuntimeError("Simulated failure")
    ):

        with patch(
            "ai_engine.extract_with_groq",
            return_value=sample
        ):

            result = extract_requirements(
                "Build a website."
            )

            assert result._provider == "Groq"

            print(
                "Test 1: Automatic provider switching - PASS"
            )


with patch(
    "ai_engine.extract_with_gemini",
    side_effect=RuntimeError("Simulated failure")
):

    with patch(
        "ai_engine.extract_with_groq",
        side_effect=RuntimeError("Simulated failure")
    ):

        try:

            extract_requirements("Build a website.")

        except RuntimeError:

            print(
                "Test 2: Both providers unavailable - PASS"
            )

        else:

            raise AssertionError(
                "Expected provider failure."
            )


print("\nAll provider switching tests passed!")