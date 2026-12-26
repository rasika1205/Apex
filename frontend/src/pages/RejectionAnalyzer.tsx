import React, { useState } from 'react';
import { toast } from 'sonner';
import { Loader } from '../components/Loader';
import { PageHead } from '../components/PageHead';
import { Trouble } from '../components/Trouble';
import { api } from '../lib/api';
import { need, readEntries, readFields, readScores, readText, readTexts } from '../lib/read';
import { useAgent } from '../lib/useAgent';
import { Model } from '../three/Model';
import { MAIN, Rows3D, SECOND } from '../three/charts/charts';
import type { Row } from '../three/charts/charts';

interface Analysis {
  missingSkills: { skill: string; importance: string; gap: string }[];
  mistakes: string[];
  suggestions: string[];
  nextSteps: { action: string; timeline: string; resources: string[] }[];
  skillGap: Row[];
}

const readAnalysis = (answer: unknown): Analysis => {
  const { missingSkills, mistakes, suggestions, nextSteps, skillGap } = readFields(answer);
  return need({
    missingSkills: readEntries(missingSkills, 'skill', ({ skill, importance, gap }) => ({ skill: readText(skill), importance: readText(importance).toLowerCase(), gap: readText(gap) })),
    mistakes: readTexts(mistakes),
    suggestions: readTexts(suggestions),
    nextSteps: readEntries(nextSteps, 'action', ({ action, timeline, resources }) => ({ action: readText(action), timeline: readText(timeline), resources: readTexts(resources) })),
    skillGap: readScores(skillGap, 'skill', 'current', 'required'),
  });
};

const LEVELS = [{ name: 'You', color: MAIN }, { name: 'The role', color: SECOND }];
const order = (i: number) => ({ '--i': i }) as React.CSSProperties;

const Result = ({ analysis, onReset }: { analysis: Analysis; onReset: () => void }) => {
  const { missingSkills, mistakes, suggestions, nextSteps, skillGap } = analysis;
  return (
    <>
      <div className="columns columns--first">
        {skillGap.length > 0 && (
          <section className="panel rise">
            <Rows3D title="You against the role" note="Skill level out of 100" first="Skill" data={skillGap} series={LEVELS} />
          </section>
        )}
        {missingSkills.length > 0 && (
          <section className="panel rise" style={order(1)}>
            <header className="card-head"><Model name="target" accent="#e58496" size={60} /><h2>Skills they missed</h2></header>
            <ul className="points">
              {missingSkills.map(({ skill, importance, gap }, i) => (
                <li key={i}><strong>{skill}</strong>{gap && <p>{gap}</p>}{importance && <small>Importance for the role: {importance}</small>}</li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <div className="columns">
        {mistakes.length > 0 && (
          <section className="panel rise">
            <header className="card-head"><Model name="puzzle" accent="#e58496" size={60} /><h2>What went wrong</h2></header>
            <ul className="points">{mistakes.map((text, i) => <li key={i}>{text}</li>)}</ul>
          </section>
        )}
        {suggestions.length > 0 && (
          <section className="panel rise" style={order(1)}>
            <header className="card-head"><Model name="bulb" size={60} /><h2>What to change</h2></header>
            <ul className="points">{suggestions.map((text, i) => <li key={i}>{text}</li>)}</ul>
          </section>
        )}
      </div>

      {nextSteps.length > 0 && (
        <section className="panel plan rise">
          <header className="card-head"><Model name="route" accent="#e58496" size={72} /><h2>Your plan</h2></header>
          <ol>
            {nextSteps.map(({ action, timeline, resources }, i) => (
              <li key={i}>
                <h3>{action}</h3>
                <p>{timeline}</p>
                {resources.length > 0 && <ul className="chips">{resources.map((text, k) => <li key={k}>{text}</li>)}</ul>}
              </li>
            ))}
          </ol>
        </section>
      )}

      <div className="page-end"><button type="button" className="button button--quiet" onClick={onReset}>Analyze another rejection</button></div>
    </>
  );
};

const RejectionAnalyzer = () => {
  const [text, setText] = useState('');
  const { state, result, problem, run, reset } = useAgent<Analysis>();

  const analyze = async () => {
    if (await run(async () => readAnalysis(await api('/rejection_analyze', { json: { rejectionText: text } })))) toast.success('The agent has found the likely reasons.');
  };

  return (
    <>
      <PageHead title="Rejection Analyzer">A rejection hurts less when it teaches you something. Paste the email and get a plan.</PageHead>

      {result ? (
        <Result analysis={result} onReset={() => { reset(); setText(''); }} />
      ) : (
        <section className="panel stagebox rise" style={order(4)} data-model-area>
          {state === 'busy' && <Loader size={190}>Comparing the email with your resume…</Loader>}
          {state === 'failed' && (
            <Trouble onRetry={() => void analyze()} other={<button type="button" className="button button--quiet" onClick={reset}>Change the email</button>}>
              {problem ?? 'The agent did not answer.'}
            </Trouble>
          )}
          {state !== 'busy' && state !== 'failed' && (
            <>
              <Model name="puzzle" accent="#e58496" size={230} watching />
              <form className="form" onSubmit={(event) => { event.preventDefault(); void analyze(); }}>
                <div className="field">
                  <label htmlFor="rejection">The rejection email</label>
                  <textarea id="rejection" className="input" rows={8} required placeholder="Dear applicant, thank you for your interest…" value={text} onChange={(event) => setText(event.target.value)} />
                </div>
                <button type="submit" className="button" disabled={!text.trim()}>Find the reasons</button>
              </form>
            </>
          )}
        </section>
      )}
    </>
  );
};

export default RejectionAnalyzer;
