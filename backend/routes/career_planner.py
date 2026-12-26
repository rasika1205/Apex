from flask import Blueprint, g, jsonify

from services.agent_runner import ask
from services.auth import uses_agent
from services.fields import required_text

bp_career = Blueprint("bp_career", __name__)

_sessions = None


def _memory():
    """What was said so far, one conversation for each user. It lasts until the server restarts."""
    global _sessions
    if _sessions is None:
        from google.adk.sessions import InMemorySessionService

        _sessions = InMemorySessionService()
    return _sessions


@bp_career.post("/career_chat")
@uses_agent
def career_chat():
    message = required_text("message")

    from agents.carrer_planner_agent import career_planner_agent

    return jsonify({"response": ask(career_planner_agent, message, g.user_id, _memory())})
