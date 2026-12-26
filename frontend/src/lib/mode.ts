import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

export type Mode = 'light' | 'dark';

const root = document.documentElement;
/** The colour of the browser's own bar above the page. */
const BAR: Record<Mode, string> = { light: '#5a9fdb', dark: '#08090c' };

/** Every visit starts in the dark. A choice holds for as long as the tab is open; index.html reads it before the first picture. */
export const getMode = (): Mode => (root.dataset.mode === 'light' ? 'light' : 'dark');

export const watchMode = (listener: () => void) => {
  window.addEventListener('mode', listener);
  return () => window.removeEventListener('mode', listener);
};

export const useMode = () => useSyncExternalStore(watchMode, getMode);

const setMode = (mode: Mode) => {
  root.dataset.mode = mode;
  root.classList.toggle('dark', mode === 'dark');
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content = BAR[mode];
  try {
    sessionStorage.setItem('mode', mode);
  } catch {
    // Without storage the choice ends with the page.
  }
  window.dispatchEvent(new Event('mode'));
};

/** What the button was last asked for. While the page is still changing, that can be ahead of what it shows. */
let wanted = getMode();
export const useWantedMode = () => useSyncExternalStore(watchMode, () => wanted);

/** Turns a running change around. */
let turn: (() => void) | null = null;

/** Changes between light and dark. The new colours spread from the button over the page. Another click on the way sends them back. */
export const switchMode = (button: Element) => {
  wanted = wanted === 'light' ? 'dark' : 'light';
  window.dispatchEvent(new Event('mode'));
  if (turn) return turn();
  if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setMode(wanted);

  const [before, next] = [getMode(), wanted];
  const { left, top, width, height } = button.getBoundingClientRect();
  const [x, y] = [left + width / 2, top + height / 2];
  root.style.setProperty('--from-x', `${x}px`);
  root.style.setProperty('--from-y', `${y}px`);

  let spread: Animation | undefined;
  turn = () => spread?.updatePlaybackRate(wanted === next ? 1 : -1);
  const change = document.startViewTransition(() => flushSync(() => setMode(next)));
  change.ready.then(() => {
    spread = root.animate({ '--reach': ['0%', '130%'] }, { duration: 1200, easing: 'cubic-bezier(0.45, 0.05, 0.35, 1)', fill: 'both', pseudoElement: '::view-transition-new(root)' });
    // Back in the button, nothing of the new colours is left to see, so the page below can change back.
    spread.onfinish = () => wanted !== next && flushSync(() => setMode(before));
    turn?.();
  }).catch(() => undefined); // The browser can skip the picture. Then the new colours are simply there.

  // Until it ends, the button is only a picture of itself, and a click on it goes to the page below.
  const again = (event: MouseEvent) => {
    if (event.detail === 0 || Math.hypot(event.clientX - x, event.clientY - y) > width / 2) return;
    event.stopPropagation();
    event.preventDefault();
    switchMode(button);
  };
  window.addEventListener('click', again, true);
  change.finished.finally(() => {
    window.removeEventListener('click', again, true);
    spread?.cancel();
    turn = null;
    if (getMode() !== wanted) setMode(wanted);
  });
};
