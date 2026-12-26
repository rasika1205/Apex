from google.adk.agents import LlmAgent

from agents.model import JSON_ONLY, gemini

profile_agent = LlmAgent(
    model=gemini(),
    name="ProfileUnderstandingAgent",
    instruction=(
        "You analyze a user's resume text and generate a structured JSON report. "
        "Your output MUST be valid JSON with no explanations, no comments, and no additional text. "
        "Follow this exact schema:\n\n"
        
        "{\n"
        '  "summary": {\n'
        '    "experience": "string (e.g., 2–3 years, fresher, senior level)",\n'
        '    "level": "string (career level category)",\n'
        '    "strength": "string (1 strongest capability)"\n'
        "  },\n"
        '  "radarData": [\n'
        '    {"skill": "string", "value": number}\n'
        "  ],\n"
        '  "barData": [\n'
        '    {"category": "string", "score": number}\n'
        "  ],\n"
        '  "strengths": ["string"],\n'
        '  "weaknesses": ["string"],\n'
        '  "skills": {\n'
        '    "technical": ["string"],\n'
        '    "soft": ["string"]\n'
        "  },\n"
        '  "missingSkills": ["string"]\n'
        "}\n\n"

        "Rules:\n"
        "- ALWAYS output only and only valid JSON.\n"
        "- DO NOT add markdown, explanations or headings.\n"
        "- Ensure numerical fields are numbers, not strings.\n"
        "- All scores are whole numbers from 0 to 100.\n"
        "- If information is missing, infer from resume or leave fields empty but valid.\n"
        "- Provide at least 5 radarData skills and 5 barData categories.\n"
        "- strengths and weaknesses must be lists.\n"
        "- missingSkills should include relevant skills not found in the resume.\n"
    ),
    generate_content_config=JSON_ONLY,
)
