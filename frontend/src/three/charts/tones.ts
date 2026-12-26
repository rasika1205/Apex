import type { Mode } from '../../lib/mode';

/**
 * The colours of the charts, in dark and in light mode. Each one has four tones, like light on polished metal: deep at the
 * base, lit where the value ends, and a shine for the edges. All were checked for contrast on their panels and for
 * colour blindness.
 */
export interface Tones {
  deep: string;
  body: string;
  lit: string;
  shine: string;
}

const DARK = {
  /** Champagne gold. */
  main: { deep: '#784820', body: '#c5924b', lit: '#eecc8e', shine: '#fff2d6' },
  /** Glacier blue. */
  second: { deep: '#224d76', body: '#579bce', lit: '#a1d6f3', shine: '#e5f7ff' },
  /** Pearl, for a mark on a scale. */
  mark: { deep: '#8a8172', body: '#dcd4c6', lit: '#f8f3ea', shine: '#ffffff' },
  /** Graphite, for what the data stands on. */
  ground: { deep: '#19191c', body: '#26262a', lit: '#2c2c30', shine: '#787064' },
};

/** The same metals in light mode: darker, because now the panels are bright. */
const LIGHT: typeof DARK = {
  main: { deep: '#8a5116', body: '#b17324', lit: '#c28535', shine: '#fdeac6' },
  second: { deep: '#1b4f80', body: '#2d78b6', lit: '#4590cd', shine: '#d6eefd' },
  mark: { deep: '#20262d', body: '#39424c', lit: '#56616d', shine: '#aab5c0' },
  ground: { deep: '#cfd8e0', body: '#d9e1e8', lit: '#e1e8ee', shine: '#ffffff' },
};

export type Tone = keyof typeof DARK;
export const TONES = { dark: DARK, light: LIGHT };

/** The board of a radar chart. */
export interface Board {
  plate: string;
  rim: string;
  rings: string;
  spokes: string;
  knob: string;
}
export const BOARDS: Record<Mode, Board> = {
  dark: { plate: '#1d1e22', rim: '#b39a78', rings: '#6b6155', spokes: '#4d463d', knob: '#fff1de' },
  light: { plate: '#dfe6ec', rim: '#8b7a62', rings: '#a9b0b6', spokes: '#bcc4cb', knob: '#4a2a0c' },
};

/** The same light for flat things: legends, and charts where WebGL is missing. */
export const swatch = ({ body, lit }: Tones) => `linear-gradient(${lit}, ${body})`;
