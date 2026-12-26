import os

from flask import Blueprint, g, jsonify

from services.agent_runner import ask
from services.auth import uses_agent
from services.fields import required_text
from services.problem import Problem

bp_application = Blueprint("application", __name__)


@bp_application.post("/apply")
@uses_agent
def auto_apply():
    # It drives a Chrome that is signed in to LinkedIn, so it can only run on the user's own computer.
    if os.getenv("AUTO_APPLY") != "true":
        raise Problem("Auto Apply works only when Apex runs on your own computer.", 501)
    job_url = required_text("job_url", 2000)

    from agents.application_agent import application_agent

    return jsonify({"agent_response": ask(application_agent, f"Apply to this job: {job_url}", g.user_id)})
