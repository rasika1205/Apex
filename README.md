
---

# Apex 🚀

**An Intelligent Career Assistance Platform**

Apex is a full-stack, AI-powered career assistance platform designed to streamline and enhance the entire job-search lifecycle. Built with a modular **Flask-based backend**, Apex integrates intelligent agents and automation tools to support users in resume optimization, job discovery, application tracking, interview preparation, and long-term career planning.

The platform is designed with **scalability, extensibility, and real-world hiring workflows** in mind, making it suitable for both individual users and future enterprise-grade extensions.

---

## ✨ Key Features

### 🔐 Profile & Resume Intelligence

* Centralized profile management
* Resume analysis and skill extraction
* Resume tailoring based on job descriptions

### 🔍 Job Discovery & Automation

* Smart job search using role, skills, and preferences
* Remote openings with real descriptions, from the free [Himalayas](https://himalayas.app) API
* Auto-apply on LinkedIn (agent-driven, only on your own computer)
* Job relevance scoring

### 📊 Application Tracking

* End-to-end job application tracker
* Status lifecycle: applied → interviewing → accepted or rejected
* Notes for every application

### 🎯 Interview Preparation

* Role-specific interview questions
* Behavioral + technical prep
* Context-aware preparation using resume & job data

### 💰 Salary Intelligence

* Salary estimation by role, location, and experience
* Market benchmarking support

### 🧠 Rejection Analysis

* Analyze rejection emails or feedback
* Identify skill gaps and improvement areas
* Actionable recommendations for future applications

### 🧭 Career Planning

* Short-term and long-term career goal planning
* Skill roadmap suggestions
* AI-assisted decision support

### 📰 Industry News

* Curated job-market and industry news
* Company and business updates relevant to user interests

---

### 🤖 AI Agents & Memory (Google ADK)

Apex leverages Google ADK (Agent Development Kit) to build modular, task-specific AI agents that power the platform’s intelligent features. Each major capability—such as resume tailoring, job matching, interview preparation, rejection analysis, and application automation—is implemented as a dedicated AI agent.

Key highlights:

- Agent-based architecture for clear separation of responsibilities
- Conversational memory: the career planner remembers what you said earlier in the conversation
- Tool calling & reasoning loops for complex workflows (e.g., analyze → plan → act)
- Session-based memory management enabling personalized, stateful user experiences

This design allows Apex to behave less like a static application and more like an intelligent career assistant that improves recommendations over time.

---
### 🖼️ Demo

A 3D staircase, built with Three.js, runs through the whole site: one step for each agent, in dark and light mode.

| | |
|---|---|
| ![Start page in dark mode](docs/start-dark.webp) | ![Start page in light mode](docs/start-light.webp) |
| ![One of the seven agents](docs/agent.webp) | ![Dashboard with 3D charts](docs/dashboard.webp) |

---

## 🏗️ System Architecture

Apex follows a **modular, blueprint-driven Flask architecture**, enabling independent development and scaling of features.

### High-Level Overview

* **Frontend:** React, TypeScript, Vite, Three.js
* **Backend:** Flask (Python), one blueprint for each feature
* **AI:** Google ADK agents on Gemini
* **Sign-in and database:** Supabase (Postgres). Row level security makes sure that everybody reaches only their own data.
* **Hosting:** Render

### Directory Structure

```text
frontend/
├── src/pages/             # One file for each page
├── src/three/             # The 3D world, objects and charts
└── src/lib/               # Sign-in, API calls, light and dark mode
backend/
├── app.py                 # Flask app and health check
├── agents/                # The AI agents and their instructions
├── routes/                # One blueprint for each feature
├── services/              # Sign-in check, database, agent runner, job search
└── requirements.lock      # Exact versions of all packages
supabase/schema.sql        # The tables and their access rules
render.yaml                # Hosting plan for Render
```

---

## 🚀 Getting Started

### Prerequisites

* Python **3.12** and Node.js **22** or newer
* A free [Supabase](https://supabase.com) project
* A free [Gemini API key](https://aistudio.google.com/apikey)
* Optional: a free [GNews key](https://gnews.io) for the news page

### 1️⃣ Set Up Supabase

1. Create a project and run [`supabase/schema.sql`](supabase/schema.sql) in its SQL editor.
2. Under **Authentication → Sign In / Providers → Email**, turn off **Confirm email**, unless you connect your own email service.
3. Copy the project URL and the publishable key.

### 2️⃣ Start the Backend

```bash
git clone https://github.com/rasika1205/Apex.git
cd Apex/backend
python -m venv venv
source venv/bin/activate       # macOS / Linux
venv\Scripts\activate          # Windows
pip install -r requirements.txt
```

Create `backend/.env`:

```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your_publishable_key
GOOGLE_API_KEY=your_gemini_key
GNEWS_API_KEY=your_gnews_key
```

```bash
python app.py                  # http://localhost:8000
```

### 3️⃣ Start the Frontend

Create `frontend/.env`:

```env
VITE_API_URL=http://localhost:8000
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_KEY=your_publishable_key
```

```bash
cd frontend
npm ci
npm run dev                    # http://localhost:3000
```

### Auto Apply

This agent fills in LinkedIn's "Easy Apply" form in your own Chrome, so it is switched off on a public server. To use it on your computer:

1. `pip install -r requirements-auto-apply.txt`
2. Add `AUTO_APPLY=true` and `CHROME_USER_DATA=<folder of a Chrome profile that is signed in to LinkedIn>` to `backend/.env`, and `CHROME_PROFILE=<name>` if it is not `Default`.
3. Add `VITE_AUTO_APPLY=true` to `frontend/.env`.

LinkedIn does not allow automated tools, so use it at your own risk.

---

## ☁️ Deployment

[`render.yaml`](render.yaml) describes both parts for [Render](https://render.com): the backend as a free web service and the frontend as a free static site.

1. Set up Supabase as described above.
2. In Render, choose **New → Blueprint** and select this repository.
3. Enter `SUPABASE_URL`, `SUPABASE_KEY`, `GOOGLE_API_KEY` and `GNEWS_API_KEY` when Render asks for them. They are stored only in Render.
4. In Supabase, enter the address of the site under **Authentication → URL Configuration → Site URL**.

Every push to `main` deploys again. Render checks `/health` before it switches to a new version of the backend.

Limits of the free plans:

* The backend sleeps after 15 minutes without visitors. The next visit wakes it up, which takes about a minute.
* Supabase pauses a project after about a week without activity. One click in its dashboard starts it again.
* Emails for forgotten passwords reach only members of your Supabase team, until you connect your own email service.
* The career planner forgets its conversations when the backend sleeps.

---

## 🔌 API Overview

Each feature is exposed via a dedicated Flask blueprint.

| Feature                | Endpoint Prefix      |
| ---------------------- | -------------------- |
| Profile Analysis       | `/profile/*`         |
| Job Finder             | `/find_jobs`         |
| Resume Tailoring       | `/tailor_resume`     |
| Interview Prep         | `/interview_prep`    |
| Salary Estimation      | `/estimate_salary`   |
| Application Automation | `/apply`             |
| Job Tracker            | `/tracker/jobs`      |
| Rejection Analyzer     | `/rejection_analyze` |
| Career Planner         | `/career_chat`       |
| Industry News          | `/news`              |
| Health Check           | `/health`            |


---

## 🧪 Development Notes

* All endpoints except `/health` need the Supabase access token of a signed-in user
* Each user can ask the agents 40 times an hour (`AGENT_REQUESTS_PER_HOUR`)
* The Gemini model can be changed with `GEMINI_MODEL`
* Direct packages are in `requirements.txt`, exact versions in `requirements.lock`

---

## License

This project is **proprietary** and protected by copyright © 2025 Rasika Gautam.

You are welcome to view the code for educational or evaluation purposes (e.g., portfolio review by recruiters).  
However, you may **not copy, modify, redistribute, or claim this project as your own** under any circumstances — including in interviews or job applications — without written permission.

---

## 🧑‍💻 Author

**Rasika Gautam**
*Data Science & AI Enthusiast* | B.Tech MAC, NSUT
[GitHub](https://github.com/rasika1205)


## 🙏 Acknowledgements

* [Flask](https://flask.palletsprojects.com/)
* [Flask-CORS](https://flask-cors.readthedocs.io/)
* [python-dotenv](https://pypi.org/project/python-dotenv/)
* [Three.js](https://threejs.org/)
* [Supabase](https://supabase.com/)
* [Himalayas](https://himalayas.app/) for the job openings
* [GNews API](https://gnews.io/)
* Open-source AI & developer communities

---

