import { useEffect, useRef, useState } from 'react';
import type { ModelState } from '../three/models';
import { problemOf } from './api';
import { setWorld } from '../three/world/store';

/** One request to an agent. While it runs, the object on the stairs shows how it goes. */
export const useAgent = <T,>() => {
  const [state, setState] = useState<ModelState>('idle');
  const [result, setResult] = useState<T | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const latest = useRef(0);

  // After leaving the page, an answer does not matter any more.
  useEffect(() => () => { latest.current = -1; }, []);

  const change = (next: ModelState) => {
    setState(next);
    setWorld({ mood: next });
  };

  /** Gives the answer, or null if it failed or a newer request has taken its place. */
  const run = async (request: () => Promise<T>): Promise<T | null> => {
    const id = ++latest.current;
    change('busy');
    try {
      const answer = await request();
      if (id !== latest.current) return null;
      setResult(answer);
      change('done');
      return answer;
    } catch (error) {
      if (id !== latest.current) return null;
      console.error(error);
      setProblem(problemOf(error));
      change('failed');
      return null;
    }
  };

  const reset = () => {
    latest.current++;
    setResult(null);
    change('idle');
  };

  return { state, result, problem, run, reset };
};
