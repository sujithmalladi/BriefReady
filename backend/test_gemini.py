"""Opt-in live Gemini smoke check. Importing this module makes no API calls."""


def main():
    import os
    from pathlib import Path

    from dotenv import load_dotenv
    from google import genai
    from google.genai import types

    load_dotenv(Path(__file__).with_name(".env"))
    api_key = os.getenv("GEMINI_API_KEY")
    model_name = os.getenv("GEMINI_MODEL")
    if not api_key or not model_name:
        print("Gemini API key or model is missing.")
        return 1

    request = """Build a modern restaurant website.
Customers should be able to view the menu
and book tables. I need it quickly and
within a reasonable budget."""

    client = None
    try:
        client = genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(
                timeout=20000,
                retry_options=types.HttpRetryOptions(attempts=1),
            ),
        )
        response = client.models.generate_content(
            model=model_name,
            contents=(
                "Identify the explicitly stated requirements "
                "and ambiguous details in this sample project "
                "request. Do not invent missing information.\n\n"
                + request
            ),
        )
        if not response.text or not response.text.strip():
            raise ValueError("Empty Gemini response.")
        print("Gemini API connected successfully!")
        print("Model:", model_name)
        print("\nAI Response:\n")
        print(response.text)
        return 0
    except Exception as error:
        print("API connection failed.")
        print("Error type:", type(error).__name__)
        print("Status code:", getattr(error, "code", "Unknown"))
        return 1
    finally:
        if client is not None:
            client.close()


if __name__ == "__main__":
    raise SystemExit(main())
