import os
import time

import requests
from flask import Blueprint, jsonify

from services.auth import signed_in
from services.problem import Problem

news_bp = Blueprint("news_bp", __name__)

def classify_category(title: str) -> str:
    title = title.lower()

    if "remote" in title:
        return "Remote"
    if "tech" in title or "ai" in title or "software" in title:
        return "Technology"
    if "career" in title or "hiring" in title or "job" in title:
        return "Career"
    if "business" in title or "corporate" in title:
        return "Business"

    return "Industry"

# The free plan allows 100 requests a day, so all visitors share one answer for an hour.
_saved = {"time": 0.0, "articles": []}


@news_bp.get("/news")
@signed_in
def get_news():
    if not _saved["articles"] or time.time() - _saved["time"] > 3600:
        _saved.update(articles=load_news(), time=time.time())
    return jsonify({"articles": _saved["articles"]})


def load_news():
    api_key = os.getenv("GNEWS_API_KEY")
    if not api_key:
        raise Problem("The news are not set up yet.", 503)
    params = {
        "q": "jobs OR hiring OR corporate OR business OR company",
        "lang": "en",
        "country": "in",
        "max": 6,
        "apikey": api_key,
    }
    try:
        data = requests.get("https://gnews.io/api/v4/search", params=params, timeout=15).json()
    except (requests.RequestException, ValueError):
        data = {}
    if not data.get("articles"):
        print("News:", data.get("errors") or "no answer", flush=True)
        raise Problem("The news service does not answer. Please try again later.", 502)

    articles = []
    for idx, article in enumerate(data["articles"]):
        published_at = article.get("publishedAt")

        articles.append({
            "id": str(idx + 1),
            "title": article.get("title", ""),
            "description": article.get("description", ""),
            "image": article.get("image") or "",
            "category": classify_category(article.get("title", "")),
            "date": published_at[:10] if published_at else "",
            "source": article.get("source", {}).get("name", "Unknown"),
            "url": article.get("url") or ""
        })

    return articles
