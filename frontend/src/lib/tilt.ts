const MOST = 3.5; // Degrees at the edge of a card.

/** Cards marked with data-tilt lean towards the pointer, and its light runs over them. Large ones ("flat") only get the light. One listener serves the whole site. */
export const startTilt = () => {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let card: HTMLElement | null = null;

  const rest = () => {
    card?.style.removeProperty('--tilt-x');
    card?.style.removeProperty('--tilt-y');
    card = null;
  };
  const lean = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    const next = (event.target as Element).closest?.<HTMLElement>('[data-tilt]') ?? null;
    if (next !== card) rest();
    if (!next) return;
    card = next;
    const { left, top, width, height } = next.getBoundingClientRect();
    const [x, y] = [event.clientX - left, event.clientY - top];
    next.style.setProperty('--light-x', `${x}px`);
    next.style.setProperty('--light-y', `${y}px`);
    if (still.matches || next.dataset.tilt === 'flat') return;
    next.style.setProperty('--tilt-x', `${((x / width) * 2 - 1) * MOST}deg`);
    next.style.setProperty('--tilt-y', `${(1 - (y / height) * 2) * MOST}deg`);
  };

  document.addEventListener('pointermove', lean, { passive: true });
  document.documentElement.addEventListener('pointerleave', rest);
  return () => {
    rest();
    document.removeEventListener('pointermove', lean);
    document.documentElement.removeEventListener('pointerleave', rest);
  };
};
