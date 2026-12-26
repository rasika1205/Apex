from flask import Blueprint, g, jsonify, request

from services.agent_runner import ask_json
from services.auth import uses_agent
from services.database import save_profile
from services.pdf_processor import extract_pdf_text
from services.problem import Problem

bp_profile = Blueprint("profile", __name__, url_prefix="/profile")


@bp_profile.post("/analyze_resume")
@uses_agent
def analyze_resume():
    if "file" not in request.files:
        raise Problem("Please choose a PDF file.", 400)
    text = extract_pdf_text(request.files["file"].stream)

    from agents.profile_agent import profile_agent

    report = ask_json(profile_agent, f"Analyze the following resume text:\n\n{text}\n\nGenerate a structured profile report.", g.user_id)
    save_profile(text, report)
    return jsonify(report)
