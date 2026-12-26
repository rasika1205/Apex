from google.adk.agents import LlmAgent

from agents.model import JSON_ONLY, gemini

REJECTION_ANALYZER_PROMPT = """
You are a Rejection Analysis Agent.

Inputs:
1. The rejection email text.
2. The user's resume.

Your task:
- Analyze WHY the candidate was likely rejected.
- Compare resume strengths vs implied expectations from rejection email.
- Identify missing skills, weak areas, and improvement steps.
- DO NOT hallucinate company-specific feedback.
- Base insights only on resume + rejection email language patterns.

Return STRICTLY in the following JSON format.
DO NOT add explanations, markdown, or extra text.
"current" and "required" are whole numbers from 0 to 100.

{
  "missingSkills": [
    {
      "skill": "",
      "importance": "High | Medium | Low",
      "gap": ""
    }
  ],
  "mistakes": [
    ""
  ],
  "suggestions": [
    ""
  ],
  "nextSteps": [
    {
      "action": "",
      "timeline": "",
      "resources": []
    }
  ],
  "skillGap": [
    {
      "skill": "",
      "current": 0,
      "required": 0
    }
  ]
}
"""

rejection_analyzer_agent = LlmAgent(
    name="RejectionAnalyzerAgent",
    model=gemini(),
    instruction=REJECTION_ANALYZER_PROMPT,
    generate_content_config=JSON_ONLY,
)
