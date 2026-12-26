import React from 'react';
import { Model } from '../three/Model';

interface TroubleProps {
  children: React.ReactNode;
  onRetry?: () => void;
  /** Another way on, for when a second try would fail as well. */
  other?: React.ReactNode;
}

/** Something did not work: what happened, and a way to try again. */
export const Trouble = ({ children, onRetry, other }: TroubleProps) => (
  <div className="trouble" role="alert">
    <Model name="alert" size={116} accent="#e58496" alive />
    <p>{children}</p>
    {(onRetry || other) && (
      <div className="buttons">
        {onRetry && <button type="button" className="button button--quiet" onClick={onRetry}>Try again</button>}
        {other}
      </div>
    )}
  </div>
);
