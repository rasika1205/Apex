import React from 'react';

/** A headline whose words rise out of the line, one after the other. The heading needs an aria-label, because some screen readers stop at every word. */
export const Words = ({ children }: { children: string }) => (
  <>
    {children.split(' ').map((word, i) => (
      <React.Fragment key={`${i} ${word}`}>
        {i > 0 && ' '}
        <span className="word" style={{ '--i': i } as React.CSSProperties}><span>{word}</span></span>
      </React.Fragment>
    ))}
  </>
);
