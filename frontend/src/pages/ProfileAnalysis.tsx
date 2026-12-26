import React, { useState } from 'react';
import { toast } from 'sonner';
import { Loader } from '../components/Loader';
import { PageHead } from '../components/PageHead';
import { Trouble } from '../components/Trouble';
import { api } from '../lib/api';
import { need, readFields, readScores, readText, readTexts } from '../lib/read';
import { useAgent } from '../lib/useAgent';
import { Model } from '../three/Model';
import { MAIN, Radar3D, Rows3D } from '../three/charts/charts';
import type { Row } from '../three/charts/charts';

interface Analysis {
  summary: { experience: string; level: string; strength: string };
  scores: Row[];
  competencies: Row[];
  strengths: string[];
  weaknesses: string[];
  skills: { technical: string[]; soft: string[] };
  missingSkills: string[];
}

const readAnalysis = (answer: unknown): Analysis => {
  const { summary, radarData, barData, strengths, weaknesses, skills, missingSkills } = readFields(answer);
  const { experience, level, strength } = readFields(summary);
  const { technical, soft } = Array.isArray(skills) ? { technical: skills, soft: [] } : readFields(skills);
  return need({
    summary: { experience: readText(experience), level: readText(level), strength: readText(strength) },
    scores: readScores(radarData, 'skill', 'value'),
    competencies: readScores(barData, 'category', 'score'),
    strengths: readTexts(strengths),
    weaknesses: readTexts(weaknesses),
    skills: { technical: readTexts(technical), soft: readTexts(soft) },
    missingSkills: readTexts(missingSkills),
  });
};

const SCORE = [{ name: 'Score', color: MAIN }];
const order = (i: number) => ({ '--i': i }) as React.CSSProperties;

const Chips = ({ title, items }: { title: string; items: string[] }) => items.length > 0 && (
  <div>
    <h3>{title}</h3>
    <ul className="chips">{items.map((item, i) => <li key={i}>{item}</li>)}</ul>
  </div>
);

const Result = ({ analysis, onReset }: { analysis: Analysis; onReset: () => void }) => {
  const { summary, scores, competencies, strengths, weaknesses, skills, missingSkills } = analysis;
  const unclear = 'Not clear from the resume';
  return (
    <>
      <dl className="panel facts rise">
        <div><Model name="briefcase" accent="#a893e6" size={72} /><dt>Experience</dt><dd>{summary.experience || unclear}</dd></div>
        <div><Model name="stairs" size={72} /><dt>Career level</dt><dd>{summary.level || unclear}</dd></div>
        <div><Model name="medal" accent="#7aa5ee" size={72} /><dt>Key strength</dt><dd>{summary.strength || unclear}</dd></div>
      </dl>

      <div className="columns">
        {scores.length > 0 && (
          <section className="panel rise" style={order(1)}>
            <Radar3D title="Skills" note="Scores out of 100" data={scores} series={SCORE} />
          </section>
        )}
        {competencies.length > 0 && (
          <section className="panel rise" style={order(2)}>
            <Rows3D title="Competencies" note="Scores out of 100" first="Competency" data={competencies} series={SCORE} />
          </section>
        )}
      </div>

      <div className="columns">
        {strengths.length > 0 && (
          <section className="panel rise">
            <header className="card-head"><Model name="trophy" accent="#7aa5ee" size={60} /><h2>What speaks for you</h2></header>
            <ul className="points">{strengths.map((text, i) => <li key={i}>{text}</li>)}</ul>
          </section>
        )}
        {weaknesses.length > 0 && (
          <section className="panel rise" style={order(1)}>
            <header className="card-head"><Model name="target" accent="#ee9160" size={60} /><h2>What to work on</h2></header>
            <ul className="points">{weaknesses.map((text, i) => <li key={i}>{text}</li>)}</ul>
          </section>
        )}
      </div>

      {[...skills.technical, ...skills.soft, ...missingSkills].length > 0 && (
        <section className="panel inventory rise">
          <h2>Your skills</h2>
          <div>
            <Chips title="Technical" items={skills.technical} />
            <Chips title="Personal" items={skills.soft} />
            <Chips title="Worth learning next" items={missingSkills} />
          </div>
        </section>
      )}

      <div className="page-end"><button type="button" className="button button--quiet" onClick={onReset}>Analyze another resume</button></div>
    </>
  );
};

const ProfileAnalysis = () => {
  const { state, result, run, reset } = useAgent<Analysis>();
  const [file, setFile] = useState<File | null>(null);
  const [over, setOver] = useState(false);

  const analyze = async (next: File | null | undefined) => {
    if (!next) return;
    if (next.type !== 'application/pdf') {
      toast.error('Please choose a PDF file.');
      return;
    }
    setFile(next);
    const form = new FormData();
    form.append('file', next);
    if (await run(async () => readAnalysis(await api('/profile/analyze_resume', { form })))) toast.success('Your resume is analyzed.');
  };

  const drop = (event: React.DragEvent) => {
    event.preventDefault();
    setOver(false);
    if (state !== 'busy') void analyze(event.dataTransfer.files[0]);
  };

  return (
    <>
      <PageHead title="Profile Analysis">Give the agent your resume. It scores your skills, names your strengths and shows what is missing.</PageHead>

      {result ? (
        <Result analysis={result} onReset={reset} />
      ) : (
        <section
          className="panel stagebox rise"
          style={order(4)}
          data-over={over || undefined}
          data-model-area
          onDragOver={(event) => { event.preventDefault(); setOver(true); }}
          onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setOver(false); }}
          onDrop={drop}
        >
          {state === 'busy' && <Loader size={190}>Reading {file?.name}…</Loader>}
          {state === 'failed' && (
            <Trouble onRetry={() => void analyze(file)} other={<button type="button" className="button button--quiet" onClick={reset}>Choose another file</button>}>
              The agent could not read your resume. If it is a scan, its text may be a picture: try a PDF whose text you can select.
            </Trouble>
          )}
          {state !== 'busy' && state !== 'failed' && (
            <>
              <Model name="resume" accent="#7aa5ee" size={250} watching active={over} />
              <div>
                <h2>{over ? 'Let go to start' : 'Drop your resume here'}</h2>
                <p>One PDF is enough. The other agents use it too, for finding jobs, tailoring and interview answers.</p>
                <label className="button">
                  <input type="file" accept="application/pdf,.pdf" className="unseen" onChange={(event) => void analyze(event.target.files?.[0])} />
                  Choose a PDF
                </label>
              </div>
            </>
          )}
        </section>
      )}
    </>
  );
};

export default ProfileAnalysis;
