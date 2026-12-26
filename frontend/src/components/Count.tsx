import React, { useEffect, useRef } from 'react';

const TIME = 1400;

/** A number that counts up as it comes into view: "87%" runs from 0% to 87%. */
export const Count = ({ children }: { children: string }) => {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const element = ref.current!;
    const end = parseFloat(children);
    if (Number.isNaN(end) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const show = (part: number) => { element.textContent = children.replace(/[\d.]+/, String(Math.round(end * part))); };
    let frame = 0;
    const run = (start: number) => {
      frame = requestAnimationFrame((now) => {
        const part = Math.min(1, Math.max(0, now - start) / TIME);
        if (part === 1) element.textContent = children;
        else {
          show(1 - (1 - part) ** 4);
          run(start);
        }
      });
    };
    show(0);
    const sight = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      sight.disconnect();
      run(performance.now());
    });
    sight.observe(element);
    return () => {
      sight.disconnect();
      cancelAnimationFrame(frame);
      element.textContent = children;
    };
  }, [children]);

  return (
    <>
      <span className="unseen">{children}</span>
      <span ref={ref} aria-hidden="true">{children}</span>
    </>
  );
};
