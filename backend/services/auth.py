import os
import time
from collections import defaultdict, deque
from functools import wraps

import jwt
from flask import g, request

from services.problem import Problem

SUPABASE_URL = os.environ["SUPABASE_URL"].rstrip("/")
ISSUER = f"{SUPABASE_URL}/auth/v1"
REQUESTS_PER_HOUR = int(os.getenv("AGENT_REQUESTS_PER_HOUR", "40"))

_keys = jwt.PyJWKClient(f"{ISSUER}/.well-known/jwks.json", lifespan=3600, timeout=10)
_recent = defaultdict(deque)


def signed_in(view):
    """Lets only signed-in users pass and notes who they are in g.user_id and g.token."""

    @wraps(view)
    def wrapper(*args, **kwargs):
        token = request.headers.get("Authorization", "").removeprefix("Bearer ").strip()
        try:
            key = _keys.get_signing_key_from_jwt(token).key
            claims = jwt.decode(
                token, key, algorithms=["ES256", "RS256"], audience="authenticated", issuer=ISSUER,
                leeway=30, options={"require": ["exp", "sub"]},
            )
        except jwt.PyJWKClientConnectionError:
            raise Problem("The sign-in service does not answer. Please try again.", 503)
        except jwt.PyJWTError:
            raise Problem("Please sign in again.", 401)
        g.user_id, g.token = claims["sub"], token
        return view(*args, **kwargs)

    return wrapper


def uses_agent(view):
    """Like signed_in, but also counts: every answer of an agent uses up the free quota that all visitors share."""

    @wraps(view)
    def wrapper(*args, **kwargs):
        times, now = _recent[g.user_id], time.monotonic()
        while times and now - times[0] > 3600:
            times.popleft()
        if len(times) >= REQUESTS_PER_HOUR:
            raise Problem("You have asked the agents a lot in the last hour. Please try again later.", 429)
        times.append(now)
        return view(*args, **kwargs)

    return signed_in(wrapper)
