from flask import Blueprint, g, jsonify

from services.agent_runner import ask_json
from services.auth import uses_agent
from services.database import get_resume
from services.fields import required_text

bp_rejection = Blueprint("rejection", __name__)


@bp_rejection.post("/rejection_analyze")
@uses_agent
def rejection_analyze():
    email = required_text("rejectionText")
    resume = get_resume()

    from agents.rejection_analyzer_agent import rejection_analyzer_agent

    return jsonify(ask_json(rejection_analyzer_agent, f"Rejection Email:\n{email}\n\nUser Resume:\n{resume}", g.user_id))
