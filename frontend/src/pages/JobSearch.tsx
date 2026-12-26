import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Copy, Download, MapPin, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog } from '../components/Dialog';
import { Loader } from '../components/Loader';
import { PageHead } from '../components/PageHead';
import { Trouble } from '../components/Trouble';
import { api, problemOf } from '../lib/api';
import { rupees } from '../lib/format';
import { need, readEntries, readFields, readLink, readNumber, readPercent, readText, readTexts } from '../lib/read';
import { useAgent } from '../lib/useAgent';
import { Model } from '../three/Model';
import { Range3D } from '../three/charts/charts';
import type { ModelState } from '../three/models';
import { setWorld } from '../three/world/store';

interface Job {
  title: string;
  company: string;
  location: string;
  salary: string;
  description: string;
  type: string;
  experience: string;
  posted: string;
  link: string;
}

const readJobs = (answer: unknown): Job[] =>
  readEntries(readFields(answer).jobs, 'title', ({ title, company, location, salary, description, type, experience, posted, link }) => ({
    title: readText(title), company: readText(company), location: readText(location), salary: known(readText(salary)), description: readText(description),
    type: known(readText(type)), experience: known(readText(experience)), posted: known(readText(posted)), link: readLink(link),
  })).filter(({ title }) => title);

interface TailoredResume {
  summary: string;
  keySkills: string[];
  experience: { title: string; company: string; duration: string; highlights: string[] }[];
}

const readResume = (answer: unknown): TailoredResume => {
  const { summary, keySkills, experience } = readFields(answer);
  return need({
    summary: readText(summary),
    keySkills: readTexts(keySkills),
    experience: readEntries(experience, 'title', ({ title, company, duration, highlights }) => ({ title: readText(title), company: readText(company), duration: readText(duration), highlights: readTexts(highlights) })),
  });
};

interface Salary {
  /** Lowest, lower quarter, median, upper quarter, highest. */
  values: [number, number, number, number, number];
  factors: string[];
}

const readSalary = (answer: unknown): Salary => {
  const { min, percentile25, median, percentile75, max, factors } = readFields(answer);
  const values = [min, percentile25, median, percentile75, max].map((value) => readNumber(value) ?? 0).sort((a, b) => a - b);
  if (values[0] <= 0) throw new Error('The estimate has no numbers');
  const lakh = values[4] < 1000; // Nobody is paid that little in a year.
  return { values: values.map((value) => (lakh ? value * 1e5 : value)) as Salary['values'], factors: readTexts(factors) };
};

interface Interview {
  questions: { type: string; question: string; answer: string }[];
  weakAreas: string[];
  topicsToStudy: string[];
}

const readInterview = (answer: unknown): Interview => {
  const { questions, weakAreas, topicsToStudy } = readFields(answer);
  return {
    questions: need(readEntries(questions, 'question', (entry) => ({ type: readText(entry.type), question: readText(entry.question), answer: readText(entry.answer) }))),
    weakAreas: readTexts(weakAreas),
    topicsToStudy: readTexts(topicsToStudy),
  };
};

/** The API writes "Not provided" or "Not specified" where it knows nothing. */
const known = (text: string) => (/^not /i.test(text) ? '' : text);
const placeOf = ({ title, company }: Job) => [title, company].filter(Boolean).join(', ');
/** The description ends with the link, which has its own button. */
const withoutLink = (text: string) => text.replace(/\s*https?:\/\/\S+\s*$/, '').trim();

const ResumeView = ({ data, match }: { data: TailoredResume; match: number | null }) => {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(data.summary);
      toast.success('Summary copied.');
    } catch {
      toast.error('The browser did not allow copying.');
    }
  };
  return (
    <div className="answer">
      {data.summary && (
        <section>
          <header><h3>Summary</h3><button type="button" className="button button--quiet button--small" onClick={copy}><Copy /> Copy</button></header>
          <p>{data.summary}</p>
        </section>
      )}
      {(data.keySkills.length > 0 || match !== null) && (
        <section>
          <header><h3>Skills to show</h3>{match !== null && <p><strong>{match}%</strong> match with the role</p>}</header>
          <ul className="chips">{data.keySkills.map((skill, i) => <li key={i}>{skill}</li>)}</ul>
        </section>
      )}
      {data.experience.length > 0 && (
        <section>
          <h3>Experience to show</h3>
          {data.experience.map(({ title, company, duration, highlights }, i) => (
            <article key={i}>
              <h4>{[title, company].filter(Boolean).join(', ')}</h4>
              <p>{duration}</p>
              <ul className="points">{highlights.map((text, k) => <li key={k}>{text}</li>)}</ul>
            </article>
          ))}
        </section>
      )}
    </div>
  );
};

const SalaryView = ({ data }: { data: Salary }) => (
  <div className="answer">
    <Range3D
      title="Salary for one year"
      note="An estimate by the agent, in rupees"
      values={data.values}
      names={['Lowest', 'Lower quarter', 'Median', 'Upper quarter', 'Highest']}
      format={rupees}
    />
    {data.factors.length > 0 && (
      <section>
        <h3>What the estimate is based on</h3>
        <ul className="points">{data.factors.map((text, i) => <li key={i}>{text}</li>)}</ul>
      </section>
    )}
  </div>
);

const InterviewView = ({ data, job }: { data: Interview; job: Job }) => {
  const save = () => {
    const parts = [
      `Interview preparation: ${placeOf(job)}`,
      ...data.questions.map(({ question, answer }, i) => `${i + 1}. ${question}\n\n${answer}`),
      data.weakAreas.length && `Be ready to talk about: ${data.weakAreas.join(', ')}`,
      data.topicsToStudy.length && `Topics to study: ${data.topicsToStudy.join(', ')}`,
    ];
    const url = URL.createObjectURL(new Blob([parts.filter(Boolean).join('\n\n---\n\n')], { type: 'text/plain' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: 'interview-preparation.txt' });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000); // Safari still reads it after the click.
    toast.success('Saved as a text file.');
  };
  return (
    <div className="answer">
      <ol className="questions">
        {data.questions.map(({ type, question, answer }, i) => (
          <li key={i}>
            <h3>{question}</h3>
            <p>{answer}</p>
            {type && <small>{type}</small>}
          </li>
        ))}
      </ol>
      {data.weakAreas.length > 0 && <section><h3>Be ready to talk about</h3><ul className="chips">{data.weakAreas.map((text, i) => <li key={i}>{text}</li>)}</ul></section>}
      {data.topicsToStudy.length > 0 && <section><h3>Study before the interview</h3><ul className="chips">{data.topicsToStudy.map((text, i) => <li key={i}>{text}</li>)}</ul></section>}
      <button type="button" className="button button--quiet" onClick={save}><Download /> Save as a text file</button>
    </div>
  );
};

/** "show" turns the answer of the agent into what the dialog shows, or fails if there is nothing in it. */
const TOOLS = {
  resume: {
    path: '/tailor_resume', name: 'Tailor resume', title: 'Your resume for this role', model: 'resume', accent: '#7aa5ee', wait: 'Tailoring your resume…',
    show: (answer: unknown) => <ResumeView data={readResume(answer)} match={readPercent(readFields(answer).matchScore)} />,
  },
  salary: {
    path: '/estimate_salary', name: 'Estimate salary', title: 'What the role may pay', model: 'coins', accent: '#e8bd78', wait: 'Working out the salary…',
    show: (answer: unknown) => <SalaryView data={readSalary(answer)} />,
  },
  interview: {
    path: '/interview_prep', name: 'Prepare interview', title: 'Questions to expect', model: 'talk', accent: '#6cc3a2', wait: 'Writing your questions…',
    show: (answer: unknown, job: Job) => <InterviewView data={readInterview(answer)} job={job} />,
  },
} as const;
type Tool = keyof typeof TOOLS;

interface Answer {
  state: ModelState;
  content?: React.ReactNode;
  problem?: string | null;
}

/** Asks the agent when it opens. Requests go on and answers stay while the dialog is closed, so that nothing is asked twice. */
const ToolDialog = ({ job, tool, open, onClose }: { job: Job; tool: Tool; open: boolean; onClose: () => void }) => {
  const { path, title, model, accent, wait, show } = TOOLS[tool];
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const key = `${tool} ${job.title} ${job.company}`;
  const { state, content, problem } = answers[key] ?? { state: 'idle' };

  const ask = async () => {
    const keep = (answer: Answer) => setAnswers((before) => ({ ...before, [key]: answer }));
    keep({ state: 'busy' });
    try {
      keep({ state: 'done', content: show(await api(path, { json: { jobDescription: job.description } }), job) });
    } catch (error) {
      console.error(error);
      keep({ state: 'failed', problem: problemOf(error) });
    }
  };
  useEffect(() => { if (open && (state === 'idle' || state === 'failed')) void ask(); }, [open, key]);
  useEffect(() => { if (state !== 'idle') setWorld({ mood: state }); }, [state]);

  return (
    <Dialog open={open} onClose={onClose} title={title} note={placeOf(job)} model={model} accent={accent} state={state === 'done' ? 'idle' : state}>
      {content ?? (state === 'failed' ? <Trouble onRetry={() => void ask()}>{problem ?? 'The agent did not answer.'}</Trouble> : <Loader>{wait}</Loader>)}
    </Dialog>
  );
};

const JobCard = ({ job, index, onTool }: { job: Job; index: number; onTool: (tool: Tool) => void }) => {
  const details = [job.type, job.experience, job.posted].filter(Boolean);
  return (
    <article className="panel job rise" style={{ '--i': index } as React.CSSProperties} data-tilt="flat">
      <Model name="tower" accent="#a893e6" seed={(job.company.length * 7 + index) % 24} size={104} />
      <div className="job__text">
        <h2>{job.title}</h2>
        <p>{[job.company, job.location].filter(Boolean).join(', ')}</p>
        <p>{job.salary || 'The salary is not in the posting'}</p>
        {details.length > 0 && <ul className="chips">{details.map((text, i) => <li key={i}>{text}</li>)}</ul>}
        {job.description && (
          <details>
            <summary>About the role</summary>
            <p>{withoutLink(job.description)}</p>
          </details>
        )}
      </div>
      <div className="job__tools">
        {(Object.keys(TOOLS) as Tool[]).map((tool) => (
          <button key={tool} type="button" className="tool" onClick={() => onTool(tool)}>
            <Model name={TOOLS[tool].model} accent={TOOLS[tool].accent} size={40} />{TOOLS[tool].name}
          </button>
        ))}
        {job.link && <a className="link" href={job.link} target="_blank" rel="noreferrer">Open the posting <ArrowUpRight /></a>}
      </div>
    </article>
  );
};

const JobSearch = () => {
  const [query, setQuery] = useState('software engineer');
  const [location, setLocation] = useState('India');
  const { state, result: jobs, problem, run } = useAgent<Job[]>();
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<{ job: Job; tool: Tool } | null>(null);

  const search = () => run(async () => readJobs(await api(`/find_jobs?${new URLSearchParams({ q: query, location })}`)));
  useEffect(() => { void search(); }, []);

  return (
    <>
      <PageHead title="Job Search">Say what you want to do and from which country. The agent finds remote openings that fit your resume.</PageHead>

      <form className="panel search rise" style={{ '--i': 4 } as React.CSSProperties} onSubmit={(event) => { event.preventDefault(); void search(); }}>
        <div className="field">
          <label htmlFor="query">Role or keywords</label>
          <div className="search__field"><Search /><input id="query" className="input" required value={query} onChange={(event) => setQuery(event.target.value)} /></div>
        </div>
        <div className="field">
          <label htmlFor="location">Country</label>
          <div className="search__field"><MapPin /><input id="location" className="input" value={location} onChange={(event) => setLocation(event.target.value)} /></div>
        </div>
        <button type="submit" className="button" disabled={state === 'busy'}>{state === 'busy' ? 'Searching…' : 'Search jobs'}</button>
      </form>

      <p className="unseen" role="status">{state === 'done' && `Openings found: ${jobs?.length}`}</p>
      <div className="jobs" aria-busy={state === 'busy'}>
        {state === 'busy' && <Loader size={190}>Looking for openings…</Loader>}
        {state === 'failed' && <Trouble onRetry={() => void search()}>{problem ?? 'The search did not work.'}</Trouble>}
        {state === 'done' && jobs?.length === 0 && (
          <div className="nothing"><Model name="magnifier" accent="#a893e6" size={150} alive /><p>No openings for this search. Try fewer words or another country.</p></div>
        )}
        {state === 'done' && jobs?.map((job, i) => (
          <JobCard key={`${job.title} ${job.company} ${i}`} job={job} index={i} onTool={(tool) => { setChosen({ job, tool }); setOpen(true); }} />
        ))}
      </div>

      {state === 'done' && Boolean(jobs?.length) && <p className="source">Openings from <a className="link" href="https://himalayas.app" target="_blank" rel="noreferrer">Himalayas</a></p>}

      {chosen && <ToolDialog {...chosen} open={open} onClose={() => setOpen(false)} />}
    </>
  );
};

export default JobSearch;
