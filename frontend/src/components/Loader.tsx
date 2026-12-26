import React from 'react';
import { Model } from '../three/Model';

export const Loader = ({ children = 'Loading…', size = 150 }: { children?: React.ReactNode; size?: number }) => (
  <div className="loader" role="status">
    <Model name="climb" size={size} alive />
    <p>{children}</p>
  </div>
);
