import React from 'react';
import { Link } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { Count } from '../components/Count';
import { PageHead } from '../components/PageHead';
import { SAMPLE_DAYS, SAMPLE_NEWS, SAMPLE_STATS, SAMPLE_WEEKS } from '../lib/samples';
import { Model } from '../three/Model';
import { Bars3D, MAIN, Ridges3D, SECOND } from '../three/charts/charts';

const APPLICATIONS = [{ name: 'Applications', color: MAIN }];
const ACTIVITY = [{ name: 'Searches', color: MAIN }, { name: 'Applications', color: SECOND }];

const ACTIONS = [
  { path: '/job-search', title: 'Search jobs', text: 'Find your next opening', model: 'magnifier', accent: '#a893e6' },
  { path: '/profile-analysis', title: 'Analyze your resume', text: 'See scores and gaps', model: 'resume', accent: '#7aa5ee' },
  { path: '/career-planner', title: 'Plan your next step', text: 'Ask the career agent', model: 'compass', accent: '#6cc3a2' },
  { path: '/auto-apply', title: 'Apply by link', text: 'Let the agent fill in the form', model: 'rocket', accent: '#ee9160' },
] as const;

const order = (i: number) => ({ '--i': i }) as React.CSSProperties;

const Dashboard = ({ user }: { user: User | null }) => {
  const name = user?.user_metadata?.name;

  return (
    <>
      <PageHead title={name ? `Welcome back, ${name}` : 'Welcome back'}>
        Here is how your job search is going. The numbers and headlines on this page are samples.
      </PageHead>

      <div className="panel stats rise" style={order(1)}>
        {SAMPLE_STATS.map(({ label, value, change, model, accent, path }) => (
          <Link key={label} to={path} className="stat">
            <Model name={model} accent={accent} size={92} />
            <span className="stat__label">{label}</span>
            <strong><Count>{value}</Count></strong>
            <span className="stat__change"><ArrowUpRight /> {change}</span>
          </Link>
        ))}
      </div>

      <div className="columns">
        <section className="panel rise" style={order(2)}>
          <Bars3D title="Applications" note="Last four weeks" data={SAMPLE_WEEKS} series={APPLICATIONS} first="Week" height={282} />
        </section>
        <section className="panel rise" style={order(3)}>
          <Ridges3D title="Activity" note="This week" data={SAMPLE_DAYS} series={ACTIVITY} />
        </section>
      </div>

      <div className="columns columns--wide-left">
        <section aria-labelledby="actions">
          <h2 id="actions" className="section-title">What would you like to do?</h2>
          <div className="actions">
            {ACTIONS.map(({ path, title, text, model, accent }) => (
              <Link key={path} to={path} className="panel action" data-tilt>
                <Model name={model} accent={accent} size={68} />
                <span><strong>{title}</strong>{text}</span>
              </Link>
            ))}
          </div>
        </section>
        <section aria-labelledby="headlines">
          <h2 id="headlines" className="section-title">Headlines</h2>
          <div className="panel headlines">
            <ul>
              {SAMPLE_NEWS.map(({ title, source, time }) => (
                <li key={title}><strong>{title}</strong><span>{source}, {time}</span></li>
              ))}
            </ul>
            <Link to="/news" className="link">All news <ArrowRight /></Link>
          </div>
        </section>
      </div>
    </>
  );
};

export default Dashboard;
