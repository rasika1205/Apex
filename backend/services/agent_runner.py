"""Runs the agents. They load in the background, because the agent kit is large."""
import asyncio
import json
import os
import threading
import time

from services.problem import Problem

ready = threading.Event()

# All agents share one event loop, because their connections to Gemini belong to the loop that opened them.
_loop = asyncio.new_event_loop()
threading.Thread(target=_loop.run_forever, daemon=True).start()


def load():
    start = time.monotonic()
    from agents import (  # noqa: F401
        carrer_planner_agent, interview_prep_agent, profile_agent, rejection_analyzer_agent, resume_tailoring_agent, salary_agent,
    )
    from google.adk.runners import Runner  # noqa: F401
    ready.set()
    print(f"Agents ready after {time.monotonic() - start:.0f} s", flush=True)


async def _run(runner, prompt, user_id, session_id):
    from google.genai import types

    service = runner.session_service
    session = await service.get_session(app_name=runner.app_name, user_id=user_id, session_id=session_id)
    if not session:
        await service.create_session(app_name=runner.app_name, user_id=user_id, session_id=session_id)
    message = types.Content(role="user", parts=[types.Part(text=prompt)])
    text = ""
    async for event in runner.run_async(user_id=user_id, session_id=session_id, new_message=message):
        if event.is_final_response() and event.content and event.content.parts:
            text = "".join(part.text for part in event.content.parts if part.text and not part.thought)
    return text


def ask(agent, prompt, user_id, session_service=None, memory_service=None):
    """The answer of an agent as text. Without a session service it knows nothing of earlier questions."""
    from google.adk.runners import Runner
    from google.adk.sessions import InMemorySessionService

    if not os.getenv("GOOGLE_API_KEY"):
        raise Problem("The agents are not set up yet.", 503)
    runner = Runner(agent=agent, app_name="Apex", session_service=session_service or InMemorySessionService(), memory_service=memory_service)
    task = asyncio.run_coroutine_threadsafe(_run(runner, prompt, user_id, "main"), _loop)
    try:
        text = task.result(timeout=100)
    except TimeoutError:
        task.cancel()
        raise Problem("The agent took too long. Please try again.", 504)
    except Exception as error:
        print("Agent:", agent.name, repr(error)[:500], flush=True)
        if getattr(error, "code", None) == 429:
            raise Problem("The agents have a lot to do right now. Please try again in a minute.", 503)
        raise Problem("The agent did not answer. Please try again.", 502)
    if not text.strip():
        raise Problem("The agent did not answer. Please try again.", 502)
    return text


def ask_json(agent, prompt, user_id):
    """The answer of an agent that writes JSON."""
    text = ask(agent, prompt, user_id)
    try:
        return json.loads(text[text.index("{"):text.rindex("}") + 1])
    except ValueError:
        print("Agent:", agent.name, "wrote no valid JSON", flush=True)
        raise Problem("The agent gave an unclear answer. Please try again.", 502)
