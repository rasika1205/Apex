import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Bell, Briefcase, Building2, Check, CircleDollarSign, Compass, Cpu, DoorOpen, FileText, FolderKanban, Gauge, Globe,
  IdCard, Info, Laptop, Lightbulb, LoaderCircle, Lock, Mail, Map, Medal, MessagesSquare, Puzzle, Rocket, Search, Send, SmilePlus, Sun,
  Target, TriangleAlert, Trophy, createLucideIcon,
} from 'lucide-react';
import { breathe, drawn, inTurn } from '../lib/turns';
import { rem } from '../lib/unit';
import type { ModelName, ModelState } from './models';
import type { ModelHandle } from './pictures';

const Stairs = createLucideIcon('Stairs', [['path', { d: 'M3 20h5v-5h5v-5h5V5h3', key: 'steps' }]]);

/** Shown until the 3D object is drawn, and for good where WebGL is missing. */
const FLAT: Record<ModelName, typeof Bell> = {
  resume: FileText, magnifier: Search, compass: Compass, rocket: Rocket, cabinet: FolderKanban, puzzle: Puzzle, globe: Globe,
  stairs: Stairs, climb: LoaderCircle, guide: SmilePlus, lock: Lock, pass: IdCard, envelope: Mail, briefcase: Briefcase,
  plane: Send, talk: MessagesSquare, medal: Medal, trophy: Trophy, coins: CircleDollarSign, check: Check, alert: TriangleAlert,
  info: Info, bulb: Lightbulb, target: Target, route: Map, gauge: Gauge, laptop: Laptop, chip: Cpu, tower: Building2, door: DoorOpen, sky: Sun,
};

type Pictures = typeof import('./pictures');
let pictures: Pictures | null | undefined;
let loading: Promise<Pictures | null> | undefined;

/** Three.js is large, so it loads after the page. Gives undefined until then, and null where WebGL is missing. */
export const usePictures = () => {
  const [ready, setReady] = useState(pictures);
  useEffect(() => {
    if (ready !== undefined) return;
    let mounted = true;
    loading ??= drawn.then(() => import('./pictures'))
      .then(async (loaded) => {
        await loaded.lit;
        return (pictures = loaded.available ? loaded : null);
      })
      .catch(() => null);
    loading.then((loaded) => inTurn(() => {
      if (mounted) setReady(loaded);
      return breathe(); // Now React builds the picture.
    }));
    return () => {
      mounted = false;
    };
  }, [ready]);
  return ready;
};

export interface ModelProps {
  name: ModelName;
  /** Width and height in pixels of the design. */
  size?: number;
  accent?: string;
  seed?: number;
  state?: ModelState;
  /** Moves all the time. Without it, the model moves while the pointer is on its button or card. */
  alive?: boolean;
  active?: boolean;
  /** Follows the pointer anywhere on the page. */
  watching?: boolean;
  /** Another flat icon for as long as the 3D object is not there. */
  flat?: typeof Bell;
}

/** A small 3D object. It is decoration: the text beside it says the same. */
export const Model = ({
  name, size = 48, accent = '#e9b986', seed = 1, state = 'idle', alive = false, active = false, watching = false, flat,
}: ModelProps) => {
  const ready = usePictures();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handleRef = useRef<ModelHandle | null>(null);
  const [drawn, setDrawn] = useState(false);
  const Flat = flat ?? FLAT[name];

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!ready || !canvas) return;
    const handle = ready.addModel(canvas, { name, accent, seed }, { state, alive, active }, () => setDrawn(true));
    handleRef.current = handle;

    const area = canvas.closest('[data-model-area], a, button, label') ?? canvas;
    const enter = () => handle.setHover(true);
    const leave = () => handle.setHover(false);
    const follow = (event: Event) => {
      const { clientX, clientY, pointerType } = event as PointerEvent;
      if (pointerType === 'touch') return;
      const bounds = canvas.getBoundingClientRect();
      const reach = watching ? window.innerWidth / 3 : bounds.width;
      const limit = (value: number) => Math.min(1, Math.max(-1, value));
      handle.look(
        limit((clientX - bounds.left - bounds.width / 2) / reach),
        limit((clientY - bounds.top - bounds.height / 2) / reach)
      );
    };
    area.addEventListener('pointerenter', enter);
    area.addEventListener('pointerleave', leave);
    area.addEventListener('focusin', enter);
    area.addEventListener('focusout', leave);
    const field = watching ? window : area;
    field.addEventListener('pointermove', follow, { passive: true });
    return () => {
      area.removeEventListener('pointerenter', enter);
      area.removeEventListener('pointerleave', leave);
      area.removeEventListener('focusin', enter);
      area.removeEventListener('focusout', leave);
      field.removeEventListener('pointermove', follow);
      handle.remove();
      handleRef.current = null;
    };
    // The mood changes without building the model again, see below.
  }, [ready, name, accent, seed, watching]);

  useEffect(() => {
    handleRef.current?.setMood({ state, alive, active });
  }, [ready, name, accent, seed, state, alive, active]);

  return (
    <span
      className="model"
      style={{ width: rem(size), height: rem(size), color: accent }}
      data-drawn={drawn || undefined}
      aria-hidden="true"
    >
      {!drawn && <Flat className={name === 'climb' ? 'model__flat model__flat--turning' : 'model__flat'} />}
      {ready && <canvas ref={canvasRef} />}
    </span>
  );
};
