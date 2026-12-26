from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.chrome.options import Options
from google.adk.agents import LlmAgent
import time
import os

from agents.model import gemini


def apply_linkedin_job(job_url: str):
    chrome_options = Options()
    chrome_options.add_argument("--remote-debugging-port=9222")
    # A Chrome profile that is signed in to LinkedIn
    chrome_options.add_argument(f"user-data-dir={os.environ['CHROME_USER_DATA']}")
    chrome_options.add_argument(f"profile-directory={os.getenv('CHROME_PROFILE', 'Default')}")

    driver = webdriver.Chrome(options=chrome_options)
    driver.get(job_url)
    time.sleep(5)

    try:

        apply_btn = driver.find_element(By.CSS_SELECTOR, "button.jobs-apply-button")
        apply_btn.click()
        time.sleep(3)


        resume_path = f"data/resumes.pdf"
        if os.path.exists(resume_path):
            upload = driver.find_element(By.CSS_SELECTOR, "input[type='file']")
            upload.send_keys(os.path.abspath(resume_path))
            time.sleep(3)


        next_buttons = driver.find_elements(By.CSS_SELECTOR, "button[aria-label='Continue to next step']")
        for btn in next_buttons:
            btn.click()
            time.sleep(2)


        submit = driver.find_element(By.CSS_SELECTOR, "button[aria-label='Submit application']")
        submit.click()

        time.sleep(2)
        driver.quit()
        return "Applied Successfully"

    except Exception as e:
        driver.quit()
        return f"Failed: {str(e)}"



def apply_to_job_tool(job_url: str) -> str:
    """Applies to the LinkedIn opening behind this link."""
    try:
        result = apply_linkedin_job(job_url)
        return f"Application result: {result}"
    except Exception as e:
        return f"Automation failed: {str(e)}"

application_agent = LlmAgent(
    model=gemini(),
    name="ApplicationAutomationAgent",
    instruction="""
You are an Application Automation Agent. 
Your job is to automatically fill job applications on supported platforms.
You MUST use the tool 'apply_to_job_tool' when the user requests automation.
The user request will ALWAYS contain the job URL.

You MUST:
1. NEVER ask follow-up questions
2. IMMEDIATELY call the tool `apply_to_job_tool`
3. Respond ONLY with the tool result
""",
    tools=[apply_to_job_tool]
)
