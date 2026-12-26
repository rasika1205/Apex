/** Invented numbers and names for pages that have no real data yet. The pages say so. */

export const SAMPLE_STATS = [
  { label: 'Jobs found', value: '142', change: '+12%', model: 'briefcase', accent: '#a893e6', path: '/job-search' },
  { label: 'Applications', value: '28', change: '+8%', model: 'plane', accent: '#6cbdd0', path: '/tracker' },
  { label: 'Interviews', value: '7', change: '+3', model: 'talk', accent: '#6cc3a2', path: '/tracker' },
  { label: 'Profile score', value: '87%', change: '+5%', model: 'medal', accent: '#7aa5ee', path: '/profile-analysis' },
] as const;

export const SAMPLE_WEEKS = [
  { label: 'Week 1', values: [4] },
  { label: 'Week 2', values: [7] },
  { label: 'Week 3', values: [5] },
  { label: 'Week 4', values: [12] },
];

/** Searches and applications. */
export const SAMPLE_DAYS = [
  { label: 'Mon', values: [15, 2] },
  { label: 'Tue', values: [22, 4] },
  { label: 'Wed', values: [18, 3] },
  { label: 'Thu', values: [25, 5] },
  { label: 'Fri', values: [20, 3] },
  { label: 'Sat', values: [8, 1] },
  { label: 'Sun', values: [5, 0] },
];

export const SAMPLE_NEWS = [
  { title: 'Tech industry hiring surge expected in Q1', source: 'Tech News', time: '2 hours ago' },
  { title: 'Remote work trends continue to rise', source: 'Career Insights', time: '5 hours ago' },
  { title: 'Top skills in demand', source: 'Job Market', time: '1 day ago' },
];

/** What a resume analysis looks like. */
export const SAMPLE_SKILLS = [
  { label: 'Python', values: [86] },
  { label: 'System design', values: [64] },
  { label: 'Cloud', values: [52] },
  { label: 'Data analysis', values: [78] },
  { label: 'Communication', values: [90] },
  { label: 'Leadership', values: [58] },
];

export const SAMPLE_STRENGTHS = ['Clear communication', 'Python in daily use', 'Reads data well'];
export const SAMPLE_GAPS_IN_WORDS = ['Cloud services', 'Leading a team', 'Larger systems'];

/** Skill level of the applicant and the level the role asks for. */
export const SAMPLE_GAPS = [
  { label: 'Kubernetes', values: [35, 80] },
  { label: 'TypeScript', values: [70, 85] },
  { label: 'Team leadership', values: [45, 70] },
];

/** A salary range in rupees a year. */
export const SAMPLE_SALARY = {
  values: [900000, 1350000, 1800000, 2400000, 3400000] as [number, number, number, number, number],
  names: ['Lowest', 'Lower quarter', 'Median', 'Upper quarter', 'Highest'] as [string, string, string, string, string],
};

export const SAMPLE_APPLICATIONS = [
  { company: 'Tech Corp', position: 'Senior Engineer', time: '2 hours ago' },
  { company: 'StartupXYZ', position: 'Full Stack Developer', time: '1 day ago' },
  { company: 'Design Co', position: 'Frontend Engineer', time: '2 days ago' },
];

const article = (title: string, description: string, photo: string, category: string, date: string) =>
  ({ title, description, image: `https://images.unsplash.com/photo-${photo}?w=800`, category, date, source: '', sample: true });

export const SAMPLE_ARTICLES = [
  article('AI in Recruitment: The Future is Here', 'How artificial intelligence is transforming the hiring process', '1677442136019-21780ecad995', 'Technology', '2025-12-07'),
  article('Salary Negotiation Tips', 'Expert advice on negotiating better compensation packages', '1554224155-6726b3ff858f', 'Career', '2025-12-06'),
  article('Top Companies Hiring Remote Workers', 'List of companies actively seeking remote talent', '1522071820081-009f0129c71c', 'Remote', '2025-12-05'),
  article('The Rise of the Gig Economy', 'Understanding the shift towards freelance and contract work', '1460925895917-afdab827c52f', 'Business', '2025-12-04'),
  article('Upskilling in the Age of AI', 'Essential skills to stay competitive in the job market', '1516321318423-f06f85e504b3', 'Career', '2025-12-03'),
  article("Tech Layoffs: What's Really Happening", 'In-depth analysis of recent tech industry layoffs', '1504384308090-c894fdcc538d', 'Industry', '2025-12-02'),
];
