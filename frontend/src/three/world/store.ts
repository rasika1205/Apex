import type { AgentId } from '../../lib/agents';
import type { ModelState } from '../models';

/** What the pages tell the staircase. This file does not load Three.js, so every page can use it. */
export interface WorldState {
  view: 'landing' | 'login' | 'signup' | 'reset' | 'dashboard' | AgentId;
  /** Landing page: 0 at the start, 1 to 7 at the agents, 8 at the door. */
  progress: number;
  /** Landing page on upright screens: where the text of the first screen ends, 1 being the lower edge. */
  textEnd: number;
  /** Sign-in pages: the light climbs one step for each field that is filled in. */
  filled: number;
  /** What the agent on the current landing is doing. */
  mood: ModelState;
}

let state: WorldState = { view: 'landing', progress: 0, textEnd: 0.5, filled: 0, mood: 'idle' };
const listeners = new Set<() => void>();

export const getWorld = () => state;

/**
 * On upright screens the stairs of the first screen fill the space between the text and the lower edge.
 * Gives the place of their middle, as part of the screen, and how far away the camera has to be for that.
 */
export const belowText = (textEnd: number) => {
  const half = Math.min(0.27, Math.max(0.19, (0.955 - textEnd) / 2));
  return { middle: textEnd + 0.03 + half, distance: 12.5 / half };
};

/** From this progress on, the scene of the landing page belongs to the door. Before, the charts still cover the screen. */
export const DOOR_FROM = 7.72;

export const setWorld = (change: Partial<WorldState>) => {
  state = { ...state, ...change };
  listeners.forEach((listener) => listener());
};

export const watchWorld = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
