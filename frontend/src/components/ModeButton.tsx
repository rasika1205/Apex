import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { switchMode, useWantedMode } from '../lib/mode';
import { Model } from '../three/Model';

/** Changes between light and dark. In the dark it shows the sun, in the light the moon. */
export const ModeButton = () => {
  const light = useWantedMode() === 'light';
  const label = light ? 'Switch to dark mode' : 'Switch to light mode';
  return (
    <button type="button" className="mode" aria-label={label} title={label} onClick={(event) => switchMode(event.currentTarget)}>
      <Model name="sky" size={40} state={light ? 'done' : 'idle'} flat={light ? Moon : Sun} />
    </button>
  );
};
