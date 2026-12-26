import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { ModeButton } from '../components/ModeButton';
import { Words } from '../components/Words';
import { AGENTS } from '../lib/agents';
import { rupees } from '../lib/format';
import { SAMPLE_GAPS, SAMPLE_GAPS_IN_WORDS, SAMPLE_SALARY, SAMPLE_SKILLS, SAMPLE_STRENGTHS } from '../lib/samples';
import { Model } from '../three/Model';
import { MAIN, Radar3D, Range3D, Rows3D, SECOND } from '../three/charts/charts';
import { DOOR_FROM, setWorld } from '../three/world/store';
import '../styles/landing.css';

const DOOR = AGENTS.length + 1;
const CHARTS = AGENTS.length + 0.4;
const STOPS = ['Start', ...AGENTS.map((agent) => agent.name), 'The door'];

const SCORE = [{ name: 'Score', color: MAIN }];
const AGAINST_ROLE = [{ name: 'You', color: MAIN }, { name: 'The role', color: SECOND }];

const order = (i: number) => ({ '--i': i }) as React.CSSProperties;

const ROCKET = AGENTS.findIndex((agent) => agent.model === 'rocket') + 1;

/** One still picture at each place for people who want less motion, and a second one at the rocket, where its engine runs. */
const stillAt = (progress: number) => {
  const place = progress > AGENTS.length ? (progress < DOOR_FROM ? AGENTS.length : DOOR) : Math.round(progress);
  return place === ROCKET && progress > place + 0.1 ? place + 0.1 : place;
};

/** Scrolling climbs the stairs: every section with a data-stop number is a place on the way up. */
const useClimb = () => {
  const pageRef = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const [charts, setCharts] = useState(false);
  const [morning, setMorning] = useState(false);

  useEffect(() => {
    const page = pageRef.current!;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    let stops: { number: number; middle: number }[] = [];
    let opening: { line: HTMLElement; top: number }[] = [];
    let bar = 0;
    let chartsEnd = 0;

    const climb = () => {
      if (!stops.length) return; // The browser can scroll before the page is measured.
      const middle = window.scrollY + window.innerHeight / 2;
      const next = stops.findIndex((stop) => stop.middle > middle);
      const from = stops[next < 0 ? stops.length - 1 : Math.max(0, next - 1)];
      const to = stops[next < 0 ? stops.length - 1 : next];
      const way = to.middle === from.middle ? 0 : (middle - from.middle) / (to.middle - from.middle);
      const progress = from.number + (to.number - from.number) * Math.min(1, Math.max(0, way));
      setWorld({ progress: still.matches ? stillAt(progress) : progress });
      setCurrent(Math.round(progress));
      opening.forEach(({ line, top }) => line.toggleAttribute('data-gone', top - window.scrollY < bar));
      // The top bar changes with the sky, but not before the last chart has passed below it.
      const passed = window.scrollY > chartsEnd - 80;
      setCharts(progress > CHARTS - 0.2 && !passed);
      setMorning(passed);
    };
    const measure = () => {
      stops = [...page.querySelectorAll<HTMLElement>('[data-stop]')].map((element) => {
        const { top, height } = element.getBoundingClientRect();
        return { number: Number(element.dataset.stop), middle: top + window.scrollY + height / 2 };
      });
      opening = [...page.querySelectorAll<HTMLElement>('.hero :is(.word, p, .hero__actions)')].map((line) => ({ line, top: line.offsetTop }));
      bar = page.querySelector<HTMLElement>('.landing__top')!.offsetHeight;
      chartsEnd = page.querySelector('.proof__charts')!.getBoundingClientRect().bottom + window.scrollY;
      const buttons = page.querySelector<HTMLElement>('.hero .hero__actions')!;
      setWorld({ textEnd: (buttons.offsetTop + buttons.offsetHeight) / window.innerHeight });
      climb();
    };

    const resize = new ResizeObserver(measure);
    resize.observe(page);
    window.addEventListener('scroll', climb, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      resize.disconnect();
      window.removeEventListener('scroll', climb);
      window.removeEventListener('resize', measure);
    };
  }, []);

  const goTo = (stop: number) => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    pageRef.current?.querySelector(`[data-stop="${stop}"]`)?.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
  };

  return { pageRef, current, charts, morning, goTo };
};

const LandingPage = () => {
  const { pageRef, current, charts, morning, goTo } = useClimb();

  return (
    <div
      ref={pageRef}
      className="landing"
      data-climbing={(current > 0 && current < DOOR) || undefined}
      data-charts={charts || undefined}
      data-morning={morning || undefined}
    >
      <header className="landing__top">
        <Link to="/" className="brand" onClick={() => window.scrollTo({ top: 0 })}>
          <Model name="stairs" size={42} />
          Apex
        </Link>
        <ModeButton />
        <nav aria-label="Account">
          <Link to="/login" className="landing__sign-in">Sign in</Link>
          <Link to="/signup" className="button button--small">Create account</Link>
        </nav>
      </header>

      <main tabIndex={-1}>
        <section className="hero" data-stop="0" data-on={current === 0 || undefined}>
          <div className="hero__text">
            <h1 aria-label="Seven steps to the job you want."><Words>Seven steps to the job you want.</Words></h1>
            <p>Apex gives you an AI agent for each one, from reading your resume to learning from a rejection.</p>
            <div className="hero__actions">
              <Link to="/signup" className="button">Create account <ArrowRight /></Link>
              <Link to="/login" className="button button--quiet">Sign in</Link>
            </div>
          </div>
          <button type="button" className="hero__hint" onClick={() => goTo(1)}><i /> Scroll to climb</button>
        </section>

        {AGENTS.map((agent, index) => (
          <section
            key={agent.id}
            className="stop"
            data-stop={index + 1}
            data-model={agent.model}
            data-on={current === index + 1 || undefined}
            aria-labelledby={`stop-${agent.id}`}
            style={{ '--accent': agent.accent } as React.CSSProperties}
          >
            <div className="stop__text">
              <h2 id={`stop-${agent.id}`} aria-label={`Step ${index + 1}: ${agent.name}`}>
                <span className="stop__number"><Words>{String(index + 1)}</Words></span><br />
                <Words>{agent.name}</Words>
              </h2>
              <p style={order(1)}>{agent.pitch}</p>
              <ul>
                {agent.facts.map((fact, i) => <li key={fact} style={order(i + 2)}>{fact}</li>)}
              </ul>
            </div>
          </section>
        ))}

        <section className="proof" data-stop={CHARTS} aria-labelledby="proof">
          <div className="proof__head">
            <h2 id="proof">What the agents hand back.</h2>
            <p>These are the charts from the app, filled with sample data. Point at one or tap it to read the numbers.</p>
          </div>
          <div className="proof__charts">
            <div className="panel">
              <Radar3D title="Your skills, scored" note="Profile Analysis" data={SAMPLE_SKILLS} series={SCORE} large />
              <div className="proof__notes">
                <div><h3>Strengths</h3><ul>{SAMPLE_STRENGTHS.map((text) => <li key={text}>{text}</li>)}</ul></div>
                <div><h3>Worth learning next</h3><ul>{SAMPLE_GAPS_IN_WORDS.map((text) => <li key={text}>{text}</li>)}</ul></div>
              </div>
            </div>
            <div className="panel"><Rows3D title="You against the role" note="Rejection Analyzer" data={SAMPLE_GAPS} series={AGAINST_ROLE} first="Skill" /></div>
            <div className="panel"><Range3D title="Salary for the role, per year" note="Job Search" {...SAMPLE_SALARY} format={rupees} /></div>
          </div>
        </section>

        <section className="door" data-stop={DOOR} data-on={current === DOOR || undefined}>
          <div className="door__text">
            <h2 aria-label="The door is open."><Words>The door is open.</Words></h2>
            <p style={order(1)}>Create an account, upload your resume and take the first step today.</p>
            <div className="hero__actions" style={order(2)}>
              <Link to="/signup" className="button button--night">Create account <ArrowRight /></Link>
              <Link to="/login" className="door__sign-in">Sign in</Link>
            </div>
          </div>
          <footer>© {new Date().getFullYear()} Apex</footer>
        </section>
      </main>

      <nav className="climb" aria-label="Steps">
        {STOPS.map((name, stop) => (
          <button
            key={name}
            type="button"
            aria-current={current === stop ? 'step' : undefined}
            data-reached={stop <= current || undefined}
            onClick={() => goTo(stop)}
          >
            <span>{name}</span>
            <i />
          </button>
        ))}
      </nav>
    </div>
  );
};

export default LandingPage;
