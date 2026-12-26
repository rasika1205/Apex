import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';
import { useMode } from '../lib/mode';
import { DOOR_FROM, belowText, getWorld, watchWorld } from './world/store';

const PICTURES = import.meta.glob<string>('./world/stills/*.webp', { eager: true, import: 'default' });

const placeNow = () => {
  const { view, progress } = getWorld();
  if (view === 'landing') return progress < 0.5 ? 'start' : progress < DOOR_FROM ? 'climb' : 'door';
  return view === 'login' || view === 'signup' || view === 'reset' ? 'sign' : 'app';
};

/** Upright pictures were taken for a text that ends in the middle of the screen. */
const TAKEN = belowText(0.5).distance;

/**
 * Pictures of the scene. "start" is the first moment of its opening flight: it stands there until the scene is ready and
 * goes on from the same moment. The others are for browsers that cannot draw the scene.
 */
const Stills = ({ flat }: { flat: boolean }) => {
  const mode = useMode();
  const place = useSyncExternalStore(watchWorld, placeNow);
  const { middle, distance } = belowText(useSyncExternalStore(watchWorld, () => getWorld().textEnd));
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches; // Without the flight.
  const pictures = flat
    ? [{ name: 'stairs', shown: true }, { name: 'door', shown: place === 'door' }]
    : [{ name: calm ? 'stairs' : 'start', shown: place !== 'sign' && place !== 'app' }];

  return (
    <>
      {pictures.map(({ name, shown }) => {
        const flight = name === 'start' ? 13 : 0; // It begins further away.
        const size = (TAKEN + flight) / (distance + flight);
        return (
          <picture
            key={`${name} ${mode}`}
            className="world__still"
            data-name={name}
            data-place={place}
            data-shown={shown || undefined}
            style={{ '--middle': `${middle * 100}%`, '--size': size } as React.CSSProperties}
          >
            <source media="(max-aspect-ratio: 9/10)" srcSet={PICTURES[`./world/stills/${name}-tall-${mode}.webp`]} />
            <img src={PICTURES[`./world/stills/${name}-wide-${mode}.webp`]} alt="" onLoad={(event) => { event.currentTarget.dataset.there = 'true'; }} />
          </picture>
        );
      })}
    </>
  );
};

/**
 * The staircase behind every page. It stays in place when the page changes, so that the camera can travel.
 * Three.js loads after the page; until then there is a drawn sky, and at the foot of the stairs a picture of them.
 */
export const WorldCanvas = () => {
  const holderRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'flat'>('loading');
  const [attempt, setAttempt] = useState(0);
  const quickLosses = useRef(0);
  const { pathname } = useLocation();
  const [stills, setStills] = useState(pathname === '/');
  const view = useSyncExternalStore(watchWorld, () => getWorld().view);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let retry = 0;
    let removed = false;
    let readyAt = Infinity;
    const fail = () => {
      setState('flat');
      setStills(true);
    };
    import('./world/createWorld')
      .then(({ createWorld }) => removed ? undefined : createWorld(holderRef.current!, {
        onReady: () => {
          readyAt = Date.now();
          setState('ready');
        },
        onLost: () => {
          fail();
          // A card that is lost again and again is left alone, but not after days in an open tab.
          quickLosses.current = Date.now() - readyAt > 60_000 ? 0 : quickLosses.current + 1;
          if (quickLosses.current < 4) retry = window.setTimeout(() => setAttempt(attempt + 1), 1500);
        },
      }))
      .then((created) => {
        if (removed) created?.();
        else stop = created;
      })
      .catch(fail);
    return () => {
      removed = true;
      window.clearTimeout(retry);
      stop?.();
    };
  }, [attempt]);

  return (
    <div className="world" data-state={state} data-view={view} aria-hidden="true">
      {stills && <Stills flat={state === 'flat'} />}
      <div ref={holderRef} className="world__canvas" onTransitionEnd={() => state === 'ready' && setStills(false)} />
    </div>
  );
};
