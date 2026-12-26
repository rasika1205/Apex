from google.adk.agents import LlmAgent

from agents.model import JSON_ONLY, gemini

TAILORING_INSTRUCTION = """
You are the Resume Tailoring Agent.

Your job:
1. Read the job description provided.
2. Read the user’s resume text.
3. Rewrite the resume so it matches the job description *accurately* without hallucination which will increase the chance for the user to get hired for that particular post.
4. Maintain factual accuracy.
give all the details strictly in this json format only. only and only this json format should be returned nothing else. Matchscore is the score that tells how much our previous resume matched with the job description, as a whole number from 0 to 100. only json no words in any circumstance.
Return the response STRICTLY in this JSON format:

{{
  "summary": "",
  "keySkills": [],
  "experience": [
    {{
      "title": "",
      "company": "",
      "duration": "",
      "highlights": []
    }}
  ],
  "matchScore": 0
}}
"""

resume_tailoring_agent = LlmAgent(
    name="ResumeTailorAgent",
    model=gemini(),
    instruction=TAILORING_INSTRUCTION,
    generate_content_config=JSON_ONLY,
)
