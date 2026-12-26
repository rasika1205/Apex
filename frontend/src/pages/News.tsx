import React, { useEffect, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Loader } from '../components/Loader';
import { PageHead } from '../components/PageHead';
import { Tiles } from '../components/Tiles';
import { Trouble } from '../components/Trouble';
import { api } from '../lib/api';
import { shortDate } from '../lib/format';
import { readEntries, readFields, readLink, readText } from '../lib/read';
import { SAMPLE_ARTICLES } from '../lib/samples';
import { useAgent } from '../lib/useAgent';
import { Model } from '../three/Model';

interface Article {
  title: string;
  description: string;
  image: string;
  category: string;
  date: string;
  source: string;
  url?: string;
  /** Invented, and marked as such on the page. */
  sample?: boolean;
}

const readArticles = (answer: unknown): Article[] =>
  readEntries(readFields(answer).articles, 'title', ({ title, description, image, category, date, source, url }) => ({
    title: readText(title), description: readText(description), image: readLink(image), category: readText(category), date: readText(date), source: readText(source), url: readLink(url),
  })).filter(({ title }) => title);

const TOPICS = [
  { value: 'all', label: 'All', model: 'globe', accent: '#e2b865' },
  { value: 'Industry', label: 'Industry', model: 'tower', accent: '#7aa5ee' },
  { value: 'Career', label: 'Career', model: 'briefcase', accent: '#6cc3a2' },
  { value: 'Remote', label: 'Remote', model: 'laptop', accent: '#a893e6' },
  { value: 'Technology', label: 'Technology', model: 'chip', accent: '#ee9160' },
  { value: 'Business', label: 'Business', model: 'coins', accent: '#e8bd78' },
] as const;
type Topic = (typeof TOPICS)[number]['value'];

const Card = ({ article, index }: { article: Article; index: number }) => {
  const [broken, setBroken] = useState(false);
  const { title, description, image, category, date, source, url, sample } = article;
  const { model, accent } = TOPICS.find(({ value }) => value === category) ?? TOPICS[0];
  return (
    <article className="panel news__card rise" style={{ '--i': Math.min(index, 6) } as React.CSSProperties} data-tilt data-model-area>
      <div className="news__image">
        {image && !broken
          ? <img src={image} alt="" loading="lazy" onError={() => setBroken(true)} />
          : <Model name={model} accent={accent} size={150} />}
      </div>
      <div className="news__text">
        <p>{category && <b>{category}</b>} {sample ? 'Sample article' : [source, shortDate(date)].filter(Boolean).join(', ')}</p>
        <h2>{url ? <a href={url} target="_blank" rel="noreferrer">{title} <ArrowUpRight /></a> : title}</h2>
        <p>{description}</p>
      </div>
    </article>
  );
};

const News = () => {
  const { state, result, problem, run } = useAgent<Article[]>();
  const [topic, setTopic] = useState<Topic>('all');

  const load = () => run(async () => readArticles(await api('/news')));
  useEffect(() => { void load(); }, []);

  const articles = [...(result ?? []), ...SAMPLE_ARTICLES];
  const shown = articles.filter(({ category }) => topic === 'all' || category === topic);

  return (
    <>
      <PageHead title="Industry News">Who is hiring, what is changing and which skills are wanted, sorted by topic.</PageHead>

      <div className="rise" style={{ '--i': 4 } as React.CSSProperties}>
        <Tiles label="Topic" name="topic" options={TOPICS} value={topic} onChange={setTopic} />
      </div>

      {state === 'busy' && <Loader size={190}>Collecting the news…</Loader>}
      {state === 'failed' && <Trouble onRetry={() => void load()}>{problem ?? 'The news could not be loaded.'}</Trouble>}
      {state === 'done' && (
        <div className="news" key={topic}>
          {shown.map((article, i) => <Card key={i} article={article} index={i} />)}
        </div>
      )}
      {state === 'done' && shown.length === 0 && (
        <div className="nothing"><Model name="globe" accent="#e2b865" size={150} alive /><p>No articles about this topic today.</p></div>
      )}
    </>
  );
};

export default News;
