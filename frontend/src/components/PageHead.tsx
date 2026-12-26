import React from 'react';
import { Words } from './Words';

/** The top of every page in the app. The free space beside it shows this page's place on the stairs. */
export const PageHead = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <header className="page-head">
    <h1 aria-label={title}><Words>{title}</Words></h1>
    <p className="rise" style={{ '--i': 3 } as React.CSSProperties}>{children}</p>
  </header>
);
