from flask import request

from services.problem import Problem


def required_text(name: str, longest: int = 20_000) -> str:
    """A text from the JSON of the request."""
    data = request.get_json(silent=True)
    text = data.get(name) if isinstance(data, dict) else None
    if not isinstance(text, str) or not text.strip():
        raise Problem(f"The field {name} is missing.", 400)
    return text.strip()[:longest]
