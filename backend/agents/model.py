import os

from google.adk.models.google_llm import Gemini
from google.genai import types

#: For agents whose answer is read by the page and not by a person.
JSON_ONLY = types.GenerateContentConfig(response_mime_type="application/json")


def gemini() -> Gemini:
    return Gemini(
        model=os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite"),
        retry_options=types.HttpRetryOptions(attempts=4, initial_delay=2, exp_base=2, max_delay=20, http_status_codes=[429, 500, 503, 504]),
    )
