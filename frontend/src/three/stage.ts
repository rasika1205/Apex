import * as THREE from 'three';
import { inTurn } from '../lib/turns';
import { approach, createStudio, settled } from './kit';
import { MODELS } from './models';
import type { ModelName, ModelState } from './models';

/**
 * One WebGL renderer for every small picture on the site: models, charts and loaders.
 * Browsers allow only a few WebGL canvases, so all visible pictures are drawn side by side into one hidden
 * canvas and then copied into ordinary canvases in the page. These scroll, stack and clip like any image.
 */

const SHEET_WIDTH = 2048;
const SHEET_MAX_HEIGHT = 2048;
/** The sheet grows in large steps, because the page has to wait each time. */
const SHEET_STEP = 512;

export interface View {
  canvas: HTMLCanvasElement;
  scene: THREE.Scene;
  camera: THREE.Camera;
  /** Moves the picture on. Returns true while it keeps changing. */
  update: (delta: number) => boolean;
  /** Called with the size in CSS pixels. */
  resize?: (width: number, height: number) => void;
  before?: () => void;
  after?: () => void;
}

interface Entry extends View {
  /** Runs once, after the first picture is really there. */
  shown?: () => void;
  context: CanvasRenderingContext2D;
  width: number;
  height: number;
  visible: boolean;
  awake: boolean;
  /** Its shaders are built. Drawing before that would hold up the whole page. */
  ready: boolean;
}

export interface ViewHandle {
  /** Draws again, for as long as update() asks for it. */
  wake: () => void;
  /** For new shapes: builds their shaders in the background, then draws and calls back. */
  prepare: (object: THREE.Object3D, then?: () => void) => void;
  remove: () => void;
}

const createRenderer = () => {
  try {
    const created = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    created.debug.checkShaderErrors = import.meta.env.DEV;
    created.setSize(SHEET_WIDTH, SHEET_STEP, false);
    created.capabilities.getMaxAnisotropy(); // Kept for later, when the card would take long to answer.
    created.setClearColor(0x000000, 0);
    created.toneMapping = THREE.NeutralToneMapping;
    created.toneMappingExposure = 1.05;
    created.setScissorTest(true);
    return created;
  } catch {
    return null; // No WebGL: the page shows flat icons instead.
  }
};

const renderer = createRenderer();
export const available = renderer !== null;
export let surroundings: THREE.Texture | null = null;

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const entries = new Map<Element, Entry>();
let sheetHeight = SHEET_STEP;
let frame = 0;
let previous = 0;

const draw = (due: Entry[]) => {
  if (!renderer || renderer.getContext().isContextLost()) return; // The last pictures stay in the page.
  let next = 0;
  while (next < due.length) {
    // Fill one sheet row by row, highest pictures first.
    const placed: { entry: Entry; x: number; y: number; width: number; height: number }[] = [];
    let x = 0;
    let y = 0;
    let rowHeight = 0;
    for (; next < due.length; next++) {
      const entry = due[next];
      // Small pictures are drawn at twice the size, which keeps thin lines clean. At exactly one half the browser's fast
      // way of scaling is as good as its best one, and that one would take 13 ms for each picture.
      const scale = entry.width < 120 ? 2 : 1;
      const width = Math.min(SHEET_WIDTH, entry.canvas.width * scale);
      const height = Math.min(SHEET_MAX_HEIGHT, entry.canvas.height * scale);
      if (x + width > SHEET_WIDTH) {
        x = 0;
        y += rowHeight;
        rowHeight = 0;
      }
      if (y + height > SHEET_MAX_HEIGHT) break;
      placed.push({ entry, x, y, width, height });
      x += width;
      rowHeight = Math.max(rowHeight, height);
    }

    const needed = y + rowHeight;
    if (needed > sheetHeight) {
      sheetHeight = Math.min(SHEET_MAX_HEIGHT, Math.ceil(needed / SHEET_STEP) * SHEET_STEP);
      renderer.setSize(SHEET_WIDTH, sheetHeight, false);
    }

    for (const { entry, ...area } of placed) {
      renderer.setViewport(area.x, area.y, area.width, area.height);
      renderer.setScissor(area.x, area.y, area.width, area.height);
      entry.before?.();
      renderer.render(entry.scene, entry.camera);
      entry.after?.();
    }
    for (const { entry, ...area } of placed) {
      const { context, canvas } = entry;
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(
        renderer.domElement, area.x, sheetHeight - area.y - area.height, area.width, area.height, 0, 0, canvas.width, canvas.height
      );
      entry.shown?.();
      entry.shown = undefined;
    }
  }
};

const advance = (list: Entry[], delta: number) => {
  for (const entry of list) entry.awake = entry.update(delta) && !reducedMotion.matches;
  draw(list.sort((a, b) => b.canvas.height - a.canvas.height));
};

const tick = (now: number) => {
  frame = 0;
  const delta = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  const due = [...entries.values()].filter((entry) => entry.awake && entry.visible && entry.ready && entry.width > 0);
  if (!due.length) return;
  advance(due, delta);
  schedule();
};

const schedule = () => {
  if (frame || !renderer) return;
  frame = requestAnimationFrame(tick);
};

const wake = (entry: Entry) => {
  entry.awake = true;
  if (!frame) previous = performance.now();
  schedule();
};

const measure = (entry: Entry, width: number, height: number) => {
  if (!width || !height || (width === entry.width && height === entry.height)) return;
  const density = Math.min(2, window.devicePixelRatio || 1);
  entry.width = width;
  entry.height = height;
  entry.canvas.width = Math.round(width * density);
  entry.canvas.height = Math.round(height * density);
  entry.resize?.(width, height);
};

const sizes = new ResizeObserver((changes) => {
  const changed: Entry[] = [];
  for (const { target, contentRect } of changes) {
    const entry = entries.get(target);
    if (!entry || (contentRect.width === entry.width && contentRect.height === entry.height)) continue;
    measure(entry, contentRect.width, contentRect.height);
    if (entry.width && entry.ready) changed.push(entry);
  }
  // A canvas is empty after a change of size: draw in the same moment, so that nobody sees it.
  if (changed.length) advance(changed, 0);
  if (changed.some((entry) => entry.awake)) schedule();
});

const sight = new IntersectionObserver(
  (changes) => {
    for (const { target, isIntersecting } of changes) {
      const entry = entries.get(target);
      if (!entry) continue;
      entry.visible = isIntersecting;
      if (isIntersecting) wake(entry);
    }
  },
  { rootMargin: '120px' }
);

reducedMotion.addEventListener('change', () => entries.forEach(wake));

const light = async () => {
  surroundings = studio.environment = await createStudio(renderer!, 'gallery');
  await settled(renderer!);
};
/** Resolves when the light around the objects is there. */
export const lit = renderer && inTurn(light);

// The browser can take the graphics card away, for example while the laptop sleeps. When it comes back, Three.js
// sends everything again except for what it has drawn itself: the light.
renderer?.domElement.addEventListener('webglcontextrestored', async () => {
  await light();
  entries.forEach((entry) => {
    if (entry.scene.environment) entry.scene.environment = surroundings;
    wake(entry);
  });
});

export const addView = (view: View): ViewHandle => {
  const context = view.canvas.getContext('2d')!;
  const entry: Entry = { ...view, context, width: 0, height: 0, visible: true, awake: true, ready: false };
  let order = 0;
  entries.set(view.canvas, entry);
  measure(entry, view.canvas.clientWidth, view.canvas.clientHeight);
  sizes.observe(view.canvas);
  sight.observe(view.canvas);
  return {
    wake: () => wake(entry),
    prepare: async (object, then) => {
      const mine = ++order;
      entry.shown = then;
      const first = !entry.ready;
      entry.ready = false;
      const show = () => {
        if (mine !== order || entries.get(view.canvas) !== entry) return;
        entry.ready = true;
        if (entry.width) advance([entry], 0);
        wake(entry);
      };
      await renderer!.compileAsync(object, view.camera, view.scene).catch(() => undefined);
      if (!first) return show(); // At once, because a change of size has cleared the canvas.
      await inTurn(async () => {
        show();
        await settled(renderer!);
      });
    },
    remove: () => {
      sizes.unobserve(view.canvas);
      sight.unobserve(view.canvas);
      entries.delete(view.canvas);
    },
  };
};

/* ---------- Models share one small photo studio ---------- */

const studio = new THREE.Scene();
studio.environmentIntensity = 0.95;
const studioCamera = new THREE.PerspectiveCamera(26, 1, 0.5, 20);
studioCamera.position.set(0, 0, 5.75);

const addLight = (color: string, strength: number, x: number, y: number, z: number) => {
  const lamp = new THREE.DirectionalLight(color, strength);
  lamp.position.set(x, y, z);
  studio.add(lamp);
};
studio.add(new THREE.HemisphereLight('#e8ecf5', '#4b4038', 0.5));
addLight('#fff6ea', 1.9, -3, 5, 5.5);
addLight('#ffb27a', 1.6, 5, 1.5, -2.5);

export interface ModelOptions {
  name: ModelName;
  accent: string;
  seed: number;
}

export interface ModelMood {
  state: ModelState;
  /** Always moving, not only under the pointer. */
  alive: boolean;
  /** Shown as chosen, as if the pointer were on it. */
  active: boolean;
}

export interface ModelHandle {
  setMood: (mood: ModelMood) => void;
  setHover: (hover: boolean) => void;
  look: (x: number, y: number) => void;
  remove: () => void;
}

export const addModel = (canvas: HTMLCanvasElement, { name, accent, seed }: ModelOptions, start: ModelMood, onDrawn: () => void): ModelHandle => {
  const { object, update } = MODELS[name](accent, seed);
  const turn = new THREE.Group();
  turn.add(object);
  turn.visible = false;
  studio.add(turn);

  let mood = start;
  let hover = false;
  let time = seed * 1.7;
  const gaze = { x: 0, y: 0 };
  const goalGaze = { x: 0, y: 0 };
  const now = { energy: 0, busy: 0, done: start.state === 'done' ? 1 : 0, failed: 0 };

  const view = addView({
    canvas,
    scene: studio,
    camera: studioCamera,
    before: () => (turn.visible = true),
    after: () => (turn.visible = false),
    update: (delta) => {
      const jump = reducedMotion.matches; // One picture for each change, and no movement in between.
      if (!jump) time += delta;
      const goals = {
        energy: hover || mood.active ? 1 : 0,
        busy: mood.state === 'busy' ? 1 : 0,
        done: mood.state === 'done' ? 1 : 0,
        failed: mood.state === 'failed' ? 1 : 0,
      };
      let settled = true;
      (Object.keys(goals) as (keyof typeof goals)[]).forEach((key) => {
        now[key] = jump ? goals[key] : approach(now[key], goals[key], key === 'energy' ? 6 : 4, delta);
        if (Math.abs(now[key] - goals[key]) < 0.004) now[key] = goals[key];
        else settled = false;
      });
      gaze.x = approach(gaze.x, goalGaze.x, 6, delta);
      gaze.y = approach(gaze.y, goalGaze.y, 6, delta);
      if (Math.abs(gaze.x - goalGaze.x) + Math.abs(gaze.y - goalGaze.y) > 0.01) settled = false;

      const alive = mood.alive || mood.state === 'busy' ? 1 : now.energy;
      turn.rotation.y = Math.sin(time * 0.9) * 0.13 * alive + now.energy * 0.22 + gaze.x * 0.24;
      turn.rotation.x = gaze.y * 0.16;
      turn.position.x = Math.sin(time * 44) * 0.07 * now.failed * (mood.state === 'failed' ? Math.max(0, 1 - now.failed) * 4 : 0);
      turn.position.y = Math.sin(time * 1.5) * 0.035 * alive;
      turn.scale.setScalar(1 + now.energy * 0.05);
      update?.({ time, delta, look: gaze, ...now });
      return mood.alive || mood.state === 'busy' || goals.energy > 0 || !settled;
    },
  });
  view.prepare(turn, onDrawn);

  return {
    setMood: (next) => {
      mood = next;
      view.wake();
    },
    setHover: (next) => {
      hover = next;
      if (!next) goalGaze.x = goalGaze.y = 0;
      view.wake();
    },
    look: (x, y) => {
      if (reducedMotion.matches) return;
      goalGaze.x = x;
      goalGaze.y = y;
      view.wake();
    },
    remove: () => {
      view.remove();
      studio.remove(turn);
    },
  };
};
