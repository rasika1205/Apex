import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Link as LinkIcon } from 'lucide-react';
import { toast } from 'sonner';
import { PageHead } from '../components/PageHead';
import { api } from '../lib/api';
import { need, readFields, readText } from '../lib/read';
import { SAMPLE_APPLICATIONS } from '../lib/samples';
import { useAgent } from '../lib/useAgent';
import { Model } from '../three/Model';
import { setWorld } from '../three/world/store';

/** The agent drives a Chrome that is signed in to LinkedIn. A public server has none, so there the page only explains it. */
const AVAILABLE = import.meta.env.VITE_AUTO_APPLY === 'true';

const STEPS = ['Check the link', 'Read the opening', 'Tailor your resume', 'Fill in the form', 'Send it for you'];

const order = (i: number) => ({ '--i': i }) as React.CSSProperties;

/** How it went stands in the words of the agent. Errors of the browser follow in further lines. */
const send = async (url: string) => {
  const words = need(readText(readFields(await api('/apply', { json: { job_url: url } })).agent_response));
  const sent = /applied successfully/i.test(words);
  return { sent, words: words.replace(/^application result:\s*/i, '').split('\n')[0], url, time: new Date() };
};

const AutoApply = () => {
  const [url, setUrl] = useState('');
  const { state, result, problem, run, reset } = useAgent<Awaited<ReturnType<typeof send>>>();
  const busy = state === 'busy';
  const progress = busy ? 'busy' : result ? (result.sent ? 'done' : 'failed') : state === 'failed' ? 'failed' : 'idle';

  // An answer can also say that it did not work, so the rocket on the stairs follows this page.
  useEffect(() => setWorld({ mood: progress }), [progress]);

  const apply = async (event: React.FormEvent) => {
    event.preventDefault();
    const answer = await run(() => send(url.trim()));
    if (answer?.sent) toast.success('Your application is on its way.');
  };

  return (
    <>
      <PageHead title="Auto Apply">Paste the link of an opening. The agent opens the form, fills it in and sends the application.</PageHead>

      <section className="panel apply rise" style={order(4)} data-model-area>
        <Model name={progress === 'done' ? 'plane' : 'rocket'} accent="#ee9160" size={210} state={progress} watching />

        <div aria-live="polite">
          {!AVAILABLE ? (
            <>
              <h2>This agent works on your own computer.</h2>
              <p>It uses your Chrome and your LinkedIn sign-in, and those should never leave your computer. That is why it is switched off on this website and runs only when you start Apex yourself.</p>
              <div className="buttons">
                <a className="button" href="https://github.com/rasika1205/Apex#auto-apply" target="_blank" rel="noreferrer">How to start it <ArrowUpRight /></a>
                <Link to="/job-search" className="button button--quiet">Search jobs</Link>
              </div>
            </>
          ) : result?.sent ? (
            <>
              <h2>Your application is sent.</h2>
              <p>On {result.time.toLocaleString([], { dateStyle: 'long', timeStyle: 'short' })}, for <a className="link" href={result.url} target="_blank" rel="noreferrer">this opening</a>. Good luck!</p>
              <div className="buttons">
                <button type="button" className="button" onClick={() => { reset(); setUrl(''); }}>Apply to another job</button>
                <Link to="/tracker" className="button button--quiet">Open the tracker <ArrowRight /></Link>
              </div>
            </>
          ) : (
            <form onSubmit={apply}>
              <h2>{busy ? 'The agent is applying for you.' : 'Which job is it?'}</h2>
              <div className="field">
                <label htmlFor="url">Link to the opening</label>
                <div className="search__field">
                  <LinkIcon />
                  <input id="url" className="input" type="url" required placeholder="https://" aria-describedby="url-hint" disabled={busy} value={url} onChange={(event) => setUrl(event.target.value)} />
                </div>
                <p id="url-hint" className="field__hint">It works for LinkedIn openings with the button “Easy Apply”.</p>
              </div>
              {progress === 'failed' && (
                <p className="notice" role="alert">
                  <Model name="alert" size={40} accent="#e58496" alive />
                  <span>{result ? `The application was not sent. The agent reports: ${result.words}` : `${problem ?? 'The agent did not answer.'} Your application was not sent.`}</span>
                </p>
              )}
              <button type="submit" className="button" disabled={busy}>{busy ? 'Applying…' : progress === 'failed' ? 'Try again' : 'Start applying'}</button>
            </form>
          )}
        </div>

        <ol className="flight" data-state={progress} aria-label="What the agent does">
          {STEPS.map((step, i) => <li key={step} style={order(i)}><span>{step}</span></li>)}
        </ol>
      </section>

      <section className="rise" style={order(5)} aria-labelledby="recent">
        <header className="list-head"><h2 id="recent">Recent applications</h2><p>Samples, to show what will stand here</p></header>
        <ul className="panel rows">
          {SAMPLE_APPLICATIONS.map(({ company, position, time }, i) => (
            <li key={company}>
              <Model name="tower" accent="#ee9160" seed={i + 3} size={52} />
              <p><strong>{position}</strong>{company}</p>
              <time>{time}</time>
              <span className="mark" data-mark="applied">Sent</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
};

export default AutoApply;
