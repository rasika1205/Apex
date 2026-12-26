"""Finds remote openings with the free API of Himalayas (https://himalayas.app/api), which asks for a link back to each posting."""
import re
from datetime import datetime, timezone

import requests
from bs4 import BeautifulSoup

from services.problem import Problem

SEARCH_URL = "https://himalayas.app/jobs/api/search"
SHOWN = 6
SIGNS = {"INR": "₹", "USD": "$", "EUR": "€", "GBP": "£"}


def _ask(query, country):
    params = {"q": query, **({"country": country} if country else {})}
    try:
        return requests.get(SEARCH_URL, params=params, timeout=15).json()
    except (requests.RequestException, ValueError):
        raise Problem("The job search does not answer. Please try again.", 502)


def _salary(job):
    low, high = job.get("minSalary"), job.get("maxSalary")
    if not low and not high:
        return "Not provided"
    sign = SIGNS.get(job.get("currency"), f"{job.get('currency') or ''} ")
    amounts = " to ".join(f"{sign}{amount:,.0f}" for amount in dict.fromkeys(filter(None, (low, high))))
    period = {"annual": "per year", "monthly": "per month", "hourly": "per hour"}.get(job.get("salaryPeriod"), "")
    return f"{amounts} {period}".strip()


def _read(job):
    text = BeautifulSoup(job.get("description") or job.get("excerpt") or "", "html.parser").get_text("\n", strip=True)
    places = job.get("locationRestrictions") or []
    return {
        "title": job.get("title") or "",
        "company": job.get("companyName") or "",
        "location": "Remote" + (f" ({', '.join(places[:3])}{' and more' if len(places) > 3 else ''})" if places else ", worldwide"),
        "salary": _salary(job),
        "description": re.sub(r"\n{2,}", "\n", text)[:6000],
        "type": job.get("employmentType") or "Not specified",
        "experience": ", ".join(job.get("seniority") or []) or "Not specified",
        "posted": datetime.fromtimestamp(int(job["pubDate"]), timezone.utc).strftime("%d %b %Y").lstrip("0") if job.get("pubDate") else "Not specified",
        "link": job.get("applicationLink") or job.get("guid") or "",
    }


def _match(job, words, skills):
    """How well a job fits, from 0 to 1: half for the words of the search in its title, half for skills from the resume."""
    title, text = job["title"].lower(), f"{job['title']} {job['description']}".lower()
    searched = sum(word in title for word in words) / len(words) if words else 0
    known = [skill for skill in skills if re.search(rf"(?<!\w){re.escape(skill)}(?!\w)", text)]
    return round(0.5 * searched + 0.5 * min(1, len(known) / 5), 2) if skills else round(searched, 2)


def search_jobs(query, place, skills):
    # "Bangalore, India" -> "India". The API knows countries only, and all its openings are remote.
    country = place.split(",")[-1].strip()
    if country.lower() in ("", "remote", "worldwide", "anywhere"):
        country = ""
    found = _ask(query, country)
    if country and "jobs" not in found:
        found = _ask(query, "")
    jobs = [_read(job) for job in found.get("jobs", [])]
    words = [word for word in re.findall(r"[\w+#.]+", query.lower()) if len(word) > 1]
    for job in jobs:
        job["match_score"] = _match(job, words, [skill.lower() for skill in skills])
    return sorted(jobs, key=lambda job: job["match_score"], reverse=True)[:SHOWN]
