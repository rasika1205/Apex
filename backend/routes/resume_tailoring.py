from flask import Blueprint, g, jsonify

from services.agent_runner import ask_json
from services.auth import uses_agent
from services.database import get_resume
from services.fields import required_text

bp_tailor = Blueprint("bp_tailor", __name__)


@bp_tailor.post("/tailor_resume")
@uses_agent
def tailor_resume():
    job = required_text("jobDescription")
    resume = get_resume()

    from agents.resume_tailoring_agent import resume_tailoring_agent

    return jsonify(ask_json(resume_tailoring_agent, f"Job Description:\n{job}\n\nResume:\n{resume}", g.user_id))
