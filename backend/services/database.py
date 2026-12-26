"""The tables in Supabase, see supabase/schema.sql. Every request carries the user's own sign-in, so the database itself
makes sure that nobody reaches the rows of somebody else."""
import os

import requests
from flask import g

from services.auth import SUPABASE_URL
from services.problem import Problem

KEY = os.environ["SUPABASE_KEY"]


def _send(method, table, params=None, json=None, prefer="return=representation"):
    try:
        answer = requests.request(
            method, f"{SUPABASE_URL}/rest/v1/{table}", params=params, json=json, timeout=15,
            headers={"apikey": KEY, "Authorization": f"Bearer {g.token}", "Prefer": prefer},
        )
        answer.raise_for_status()
    except requests.RequestException as error:
        details = error.response.text if error.response is not None else error
        print("Database:", method, table, details, flush=True)
        raise Problem("The database does not answer. Please try again.", 502)
    return answer.json()


def find(table, **params):
    return _send("GET", table, params)


def add(table, row):
    return _send("POST", table, json=row)[0]


def change(table, row_id, values):
    return _send("PATCH", table, {"id": f"eq.{row_id}"}, values)


def remove(table, row_id):
    return _send("DELETE", table, {"id": f"eq.{row_id}"})


def save_profile(resume, report):
    _send(
        "POST", "profiles", {"on_conflict": "user_id"},
        {"user_id": g.user_id, "resume": resume, "report": report},
        prefer="return=representation,resolution=merge-duplicates",
    )


def get_profile():
    """The resume and its report, or None before the first analysis."""
    rows = find("profiles", select="resume,report", limit=1)
    return rows[0] if rows else None


def get_resume():
    profile = get_profile()
    if not profile:
        raise Problem("The agent needs your resume first. Upload it under Profile Analysis.", 409)
    return profile["resume"]
