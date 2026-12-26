import React from 'react';

/** The start screen from index.html, while the session is being checked and the first page loads. */
export const Boot = () => (
  <div className="boot" role="status" aria-label="Loading Apex">
    <div className="boot__stairs">
      {[0, 1, 2, 3, 4].map((n) => (
        <i key={n} style={{ '--n': n } as React.CSSProperties} />
      ))}
    </div>
  </div>
);
