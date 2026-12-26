from google.adk.agents import LlmAgent

from agents.model import JSON_ONLY, gemini

INTERVIEW_PROMPT = """
You are an Interview Preparation Agent.

INPUT:
1. Job Description
2. The resume of the candidate

TASK:
Generate interview preparation strictly in the following JSON format ONLY.
Do NOT add explanations or markdown.

OUTPUT FORMAT (STRICT JSON):

{
  "questions": [
    {
      "type": "Technical | Behavioral",
      "question": "Question text",
      "answer": "Strong concise answer using the resume"
    }
  ],
  "weakAreas": ["area1", "area2"],
  "topicsToStudy": ["topic1", "topic2"]
}

RULES:
- 8–10 total questions
- Answers MUST come from the resume
- If resume lacks something, mention it in weakAreas
- NO markdown
- NO text outside JSON
"""

interview_prep_agent = LlmAgent(
    name="InterviewPrepAgent",
    model=gemini(),
    instruction=INTERVIEW_PROMPT,
    generate_content_config=JSON_ONLY,
)
