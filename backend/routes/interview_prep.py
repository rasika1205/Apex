from flask import Blueprint, g, jsonify

from services.agent_runner import ask_json
from services.auth import uses_agent
from services.database import get_resume
from services.fields import required_text

bp_interview = Blueprint("bp_interview", __name__)


@bp_interview.post("/interview_prep")
@uses_agent
def interview_prep():
    job = required_text("jobDescription")
    resume = get_resume()

    from agents.interview_prep_agent import interview_prep_agent

    return jsonify(ask_json(interview_prep_agent, f"Job Description:\n{job}\n\nResume:\n{resume}", g.user_id))
