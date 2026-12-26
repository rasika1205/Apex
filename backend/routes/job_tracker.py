from datetime import date

from flask import Blueprint, jsonify, request

from services import database
from services.auth import signed_in
from services.fields import required_text
from services.problem import Problem

bp_tracker = Blueprint("tracker", __name__, url_prefix="/tracker/jobs")

TABLE = "job_applications"
STATUSES = ("applied", "interviewing", "rejected", "accepted")


def _status_and_notes():
    status, notes = required_text("status"), request.get_json().get("notes") or ""
    if status not in STATUSES or not isinstance(notes, str):
        raise Problem("This status or note is not possible.", 400)
    return {"status": status, "notes": notes[:5000]}


@bp_tracker.get("")
@signed_in
def get_jobs():
    return jsonify(database.find(TABLE, select="*", order="created_at.desc"))


@bp_tracker.post("")
@signed_in
def add_job():
    job = {"company": required_text("company", 200), "position": required_text("position", 200), **_status_and_notes()}
    try:
        job["applied_date"] = date.fromisoformat(request.get_json().get("applied_date") or date.today().isoformat()).isoformat()
    except (TypeError, ValueError):
        raise Problem("This is not a date.", 400)
    return jsonify({"id": database.add(TABLE, job)["id"]}), 201


@bp_tracker.put("/<uuid:job_id>")
@signed_in
def update_job(job_id):
    if not database.change(TABLE, job_id, _status_and_notes()):
        raise Problem("This application no longer exists.", 404)
    return jsonify({"success": True})


@bp_tracker.delete("/<uuid:job_id>")
@signed_in
def delete_job(job_id):
    database.remove(TABLE, job_id)
    return jsonify({"deleted": True})
