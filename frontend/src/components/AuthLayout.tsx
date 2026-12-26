import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { Model } from '../three/Model';
import type { ModelName, ModelState } from '../three/models';
import { setWorld } from '../three/world/store';
import { ModeButton } from './ModeButton';
import '../styles/auth.css';

interface AuthLayoutProps {
  model: ModelName;
  accent: string;
  title: string;
  text: string;
  state: ModelState;
  error?: string;
  /** How many fields are filled in. The light on the stairs climbs one step for each. */
  filled: number;
  children: React.ReactNode;
}

/** The page around the sign-in, sign-up and reset forms, at the foot of the stairs. */
export const AuthLayout = ({ model, accent, title, text, state, error, filled, children }: AuthLayoutProps) => {
  useEffect(() => setWorld({ filled }), [filled]);

  return (
    <div className="auth">
      <Link to="/" className="auth__back"><ArrowLeft /> Back to the stairs</Link>
      <ModeButton />
      <main className="panel auth__card" tabIndex={-1} data-model-area>
        <Model name={model} size={124} accent={accent} state={state} watching />
        <h1>{title}</h1>
        <p className="auth__text" role="status">{text}</p>
        {error && <p className="notice" role="alert"><Model name="alert" size={40} alive /> {error}</p>}
        {children}
      </main>
    </div>
  );
};

interface AuthFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  hint?: string;
  onValue: (value: string) => void;
}

export const AuthField = ({ id, label, hint, onValue, type = 'text', ...input }: AuthFieldProps) => {
  const [visible, setVisible] = useState(false);
  const secret = type === 'password';

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="auth__field">
        <input
          {...input}
          id={id}
          className="input"
          type={secret && visible ? 'text' : type}
          aria-describedby={hint ? `${id}-hint` : undefined}
          onChange={(event) => onValue(event.target.value)}
        />
        {secret && (
          <button type="button" onClick={() => setVisible(!visible)} aria-label="Show password" aria-pressed={visible}>
            {visible ? <EyeOff /> : <Eye />}
          </button>
        )}
      </div>
      {hint && <p id={`${id}-hint`} className="field__hint">{hint}</p>}
    </div>
  );
};

/** Browsers report an unreachable server in their own words ("Failed to fetch"). */
export const authMessage = (error: unknown, fallback: string) => {
  const message = error instanceof Error ? error.message : '';
  if (/fetch|network|load failed/i.test(message)) return 'The sign-in service does not answer. Check your connection or try again later.';
  return message || fallback;
};

export const isEmail = (value: string) => /^\S+@\S+\.\S+$/.test(value);
