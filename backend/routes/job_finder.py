from flask import Blueprint, jsonify, request

from services.auth import signed_in
from services.database import get_profile
from services.job_finder import search_jobs
from services.problem import Problem

bp_jobfinder = Blueprint("job_finder", __name__)


@bp_jobfinder.get("/find_jobs")
@signed_in
def find_jobs():
    query = request.args.get("q", "").strip()[:200]
    location = request.args.get("location", "India").strip()[:100]
    if not query:
        raise Problem("Please say what you are looking for.", 400)

    # With an analyzed resume, openings that need its skills come first.
    profile = get_profile()
    skills = (profile["report"].get("skills") or {}) if profile else {}
    technical = skills.get("technical") if isinstance(skills, dict) else skills
    jobs = search_jobs(query, location, [skill for skill in technical or [] if isinstance(skill, str)])
    return jsonify({"jobs": jobs, "query": query, "location": location})
