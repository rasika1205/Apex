import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { PageHead } from '../components/PageHead';
import { RichText } from '../components/RichText';
import { api } from '../lib/api';
import { need, readFields, readText } from '../lib/read';
import { unit } from '../lib/unit';
import { useAgent } from '../lib/useAgent';
import { Model } from '../three/Model';

interface Message {
  from: 'you' | 'agent';
  text: string;
  time: Date;
}

const QUESTIONS = [
  'What skills should I learn for career growth?',
  'How do I transition to a tech lead role?',
  'What certifications are valuable?',
  'How can I improve my resume?',
  'What are the current job market trends?',
  'How do I negotiate salary?',
];

const GREETING = 'Hello! I can help you with career advice, new skills, the job market and a plan for your next step. What would you like to talk about?';

const clock = (time: Date) => time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

const CareerPlanner = () => {
  const [messages, setMessages] = useState<Message[]>(() => [{ from: 'agent', text: GREETING, time: new Date() }]);
  const [input, setInput] = useState('');
  const { state, problem, run } = useAgent<string>();
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const busy = state === 'busy';

  // An answer is read from its beginning, everything else happens at the end.
  useEffect(() => {
    const list = listRef.current!;
    const last = list.querySelector<HTMLElement>('.message:last-of-type');
    if (messages.length === 1 || !last) return;
    list.scrollTo({ top: last.dataset.from === 'agent' ? last.offsetTop - 24 : list.scrollHeight });
  }, [messages.length, state]);

  // The field grows with the text.
  useEffect(() => {
    const field = inputRef.current!;
    field.style.height = 'auto';
    field.style.height = `${Math.min(180 * unit(), field.scrollHeight + 2)}px`;
  }, [input]);

  const answer = async (text: string) => {
    const reply = await run(async () => need(readText(readFields(await api('/career_chat', { json: { message: text } })).response)));
    if (reply) setMessages((before) => [...before, { from: 'agent', text: reply, time: new Date() }]);
    inputRef.current?.focus({ preventScroll: true });
  };
  const send = (text: string) => {
    if (!text.trim() || busy) return;
    setMessages((before) => [...before, { from: 'you', text: text.trim(), time: new Date() }]);
    setInput('');
    void answer(text.trim());
  };

  return (
    <>
      <PageHead title="Career Planner">Ask about a new role, a certificate or a pay talk. The agent answers with a plan you can follow.</PageHead>

      <div className="chat">
        <section className="panel chat__window rise" style={{ '--i': 4 } as React.CSSProperties} aria-label="Conversation">
          <header>
            <Model name="guide" accent="#6cc3a2" size={84} state={busy ? 'busy' : 'idle'} watching />
            <div>
              <h2>Career guide</h2>
              <p>{busy ? 'Thinking about your question…' : 'Ready for your question'}</p>
            </div>
          </header>

          <div ref={listRef} className="chat__list" role="log" tabIndex={0} aria-label="Messages">
            {messages.map(({ from, text, time }, i) => (
              <article key={i} className="message" data-from={from}>
                <span className="unseen">{from === 'you' ? 'You' : 'Career guide'}:</span>
                {from === 'you' ? <p>{text}</p> : <RichText>{text}</RichText>}
                <time dateTime={time.toISOString()}>{clock(time)}</time>
              </article>
            ))}
            {busy && <div className="chat__wait"><i /><i /><i /></div>}
            {state === 'failed' && (
              <p className="notice" role="alert">
                <Model name="alert" size={40} accent="#e58496" alive /> {problem ?? 'The agent did not answer.'}
                <button type="button" className="link" onClick={() => void answer(messages.at(-1)!.text)}>Try again</button>
              </p>
            )}
          </div>

          <form onSubmit={(event) => { event.preventDefault(); send(input); }}>
            <label htmlFor="message" className="unseen">Your question</label>
            <textarea
              id="message"
              ref={inputRef}
              className="input"
              rows={1}
              placeholder="Ask about your career"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
                event.preventDefault();
                send(input);
              }}
            />
            <button type="submit" className="button button--square" aria-label="Send" disabled={busy || !input.trim()}><ArrowUp /></button>
          </form>
        </section>

        <section className="panel chat__ideas rise" style={{ '--i': 5 } as React.CSSProperties} aria-labelledby="ideas">
          <h2 id="ideas">Questions to start with</h2>
          <ul>
            {QUESTIONS.map((question) => (
              <li key={question}><button type="button" disabled={busy} onClick={() => send(question)}>{question}</button></li>
            ))}
          </ul>
          <p className="notice notice--plain"><Model name="bulb" size={56} /> The more the agent knows about your goals and experience, the better it can advise you.</p>
        </section>
      </div>
    </>
  );
};

export default CareerPlanner;
