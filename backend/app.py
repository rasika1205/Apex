import threading

from dotenv import load_dotenv

load_dotenv()

from flask import Flask, jsonify
from flask_cors import CORS

from routes.application import bp_application
from routes.career_planner import bp_career
from routes.interview_prep import bp_interview
from routes.job_finder import bp_jobfinder
from routes.job_tracker import bp_tracker
from routes.news_route import news_bp
from routes.profile import bp_profile
from routes.rejection_analyzer import bp_rejection
from routes.resume_tailoring import bp_tailor
from routes.salary_estimator import bp_salary
from services import agent_runner
from services.problem import Problem

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 5 * 1024 * 1024
CORS(app)  # Any website may ask, but only a signed-in user gets an answer.

for blueprint in (
    bp_profile, bp_jobfinder, bp_interview, bp_tailor, bp_salary,
    bp_career, bp_rejection, bp_application, bp_tracker, news_bp,
):
    app.register_blueprint(blueprint)


@app.get("/health")
def health():
    return jsonify({"status": "ok", "agents": agent_runner.ready.is_set()})


@app.errorhandler(Problem)
def show_problem(problem):
    return jsonify({"error": problem.message}), problem.status


@app.errorhandler(413)
def too_large(_):
    return jsonify({"error": "This file is too large. Up to 5 MB work."}), 413


# Loading the agents takes a while on a small server. Until then, everything else already works.
threading.Thread(target=agent_runner.load, daemon=True).start()


if __name__ == "__main__":
    app.run(port=8000)
