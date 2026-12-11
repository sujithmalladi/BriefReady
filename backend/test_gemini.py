import os
from pathlib import Path

from dotenv import load_dotenv
from google import genai

load_dotenv(Path(__file__).with_name(".env"))

api_key = os.getenv("GEMINI_API_KEY")
model_name = os.getenv("GEMINI_MODEL")

if not api_key:
    raise ValueError("Gemini API key is missing")

client = genai.Client(api_key=api_key)

request = """
Build a modern restaurant website.
Customers should be able to view the menu
and book tables. I need it quickly and
within a reasonable budget.
"""

try:
    response = client.models.generate_content(
        model=model_name,
        contents=(
            "Identify the explicitly stated requirements "
            "and ambiguous details in this sample project "
            "request. Do not invent missing information.\n\n"
            + request
        )
    )

    print("Gemini API connected successfully!")
    print("Model:", model_name)
    print("\nAI Response:\n")
    print(response.text)

except Exception as error:
    print("API connection failed.")
    print("Error type:", type(error).__name__)
    print("Status code:", getattr(error, "code", "Unknown"))
