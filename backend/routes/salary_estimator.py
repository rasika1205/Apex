from flask import Blueprint, g, jsonify

from services.agent_runner import ask_json
from services.auth import uses_agent
from services.fields import required_text

bp_salary = Blueprint("bp_salary", __name__)


@bp_salary.post("/estimate_salary")
@uses_agent
def estimate_salary():
    job = required_text("jobDescription")

    from agents.salary_agent import salary_estimator_agent

    return jsonify(ask_json(salary_estimator_agent, f"Estimate the salary for this job.\n\nJob Description:\n{job}", g.user_id))
