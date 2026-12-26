/** The seven agents, in the order in which the landing page passes them on the way up. */
export const AGENTS = [
  {
    id: 'profile',
    path: '/profile-analysis',
    name: 'Profile Analysis',
    accent: '#7aa5ee',
    model: 'resume',
    pitch: 'Upload your resume once. The agent reads it, scores your skills and shows what is missing for the roles you want.',
    facts: ['Skill and competency scores', 'Strengths and gaps in plain words', 'What to learn next'],
  },
  {
    id: 'search',
    path: '/job-search',
    name: 'Job Search',
    accent: '#a893e6',
    model: 'magnifier',
    pitch: 'Say what you want to do and where. The agent looks for openings with the skills from your resume and prepares each one with you.',
    facts: ['A resume tailored to the opening', 'The salary range for the role', 'Interview questions with answers'],
  },
  {
    id: 'planner',
    path: '/career-planner',
    name: 'Career Planner',
    accent: '#6cc3a2',
    model: 'compass',
    pitch: 'Ask about your next step: a new role, a certificate, a pay talk. The agent answers with a plan you can follow.',
    facts: ['Skills worth your time', 'Ways into a new role', 'Help with pay talks'],
  },
  {
    id: 'apply',
    path: '/auto-apply',
    name: 'Auto Apply',
    accent: '#ee9160',
    model: 'rocket',
    pitch: 'Paste the link of a LinkedIn opening. The agent opens the form, fills it in and sends the application. It works when you run Apex on your own computer.',
    facts: ['One link is enough', 'Your details filled in', 'You learn if it worked'],
  },
  {
    id: 'tracker',
    path: '/tracker',
    name: 'Job Tracker',
    accent: '#6cbdd0',
    model: 'cabinet',
    pitch: 'Every application in one place, from sent to signed, with its date, its status and your notes.',
    facts: ['Status at a glance', 'Notes for each company', 'Nothing gets lost'],
  },
  {
    id: 'analyzer',
    path: '/analyzer',
    name: 'Rejection Analyzer',
    accent: '#e58496',
    model: 'puzzle',
    pitch: 'Paste a rejection email. The agent compares it with your resume and turns it into a list of things you can fix.',
    facts: ['Likely reasons', 'Your skills against the role', 'An action plan with a timeline'],
  },
  {
    id: 'news',
    path: '/news',
    name: 'Industry News',
    accent: '#e2b865',
    model: 'globe',
    pitch: 'Hiring news, sorted by topic, so you know which way the market is moving before you apply.',
    facts: ['Updated from live sources', 'Sorted by topic', 'Short enough for a coffee break'],
  },
] as const;

export type Agent = (typeof AGENTS)[number];
export type AgentId = Agent['id'];
