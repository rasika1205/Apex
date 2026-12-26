import * as THREE from 'three';
import { approach, clamp } from '../kit';
import { addView } from '../stage';
import { FAR, polish, setGlow } from './polish';
import type { Polish } from './polish';
import { REST } from './shapes';
import type { Solid } from './shapes';

/**
 * Charts made of solid blocks. The camera has no perspective: everything on the front plane lies exactly on its
 * CSS pixel, so that bars, grid lines and labels fit together. Only the depth leans, and follows the pointer.
 */

const GROW_TIME = 0.8;

const outline = (points: THREE.Vector2[], rounded: number[], radius: number) => {
  const shape = new THREE.Shape();
  points.forEach((corner, i) => {
    const go = (x: number, y: number) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y));
    if (!rounded.includes(i)) return go(corner.x, corner.y);
    const towards = (other: THREE.Vector2) => other.clone().sub(corner).setLength(radius).add(corner);
    const from = towards(points.at(i - 1)!);
    const to = towards(points[(i + 1) % points.length]);
    go(from.x, from.y);
    shape.quadraticCurveTo(corner.x, corner.y, to.x, to.y);
  });
  return shape;
};

/** A bar, a shelf or a floor. Its fine edges catch the light. */
const createBlock = ({ points, grows, back = 0, depth = 14 }: Solid, height: number) => {
  const corners = points.map(([x, y]) => new THREE.Vector2(x, height - y));
  const box = new THREE.Box2().setFromPoints(corners);
  const size = box.getSize(new THREE.Vector2());
  const smallest = Math.min(size.x, size.y);
  const radius = grows ? Math.min(3.5, smallest / 2) : 0;
  const edge = Math.min(1, smallest / 5);
  const shape = outline(corners, radius > 0.5 ? (grows === 'up' ? [1, 2] : [2, 3]) : [], radius);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: depth - edge * 2, bevelThickness: edge, bevelSize: edge, bevelOffset: -edge, bevelSegments: 1, curveSegments: 6,
  });
  const base = new THREE.Vector2(grows === 'right' ? box.min.x : 0, grows === 'up' ? box.min.y : 0);
  geometry.translate(-base.x, -base.y, edge - depth - back);
  setGlow(geometry, (x, y) => (grows === 'up' ? y / size.y : grows === 'right' ? x / size.x : 1));
  return { geometry, base };
};

/** The area below a line. Its light follows the crest and fades towards the base. */
const createRidge = ({ points, back = 0, depth = 14 }: Solid, height: number) => {
  const crest = points.slice(1, -1);
  const base = new THREE.Vector2(0, height - points[0][1]);
  const place: number[] = [];
  const face: number[] = [];
  const glow: number[] = [];
  const near = -back;
  const far = -back - depth;
  const tops = crest.map(([x, y]) => [x, height - y - base.y]);
  const highest = Math.max(1, ...tops.map(([, y]) => y));
  const reach = Math.max(8, highest * 0.2); // How far down the light of the crest goes.
  type Corner = [x: number, y: number, z: number, along: number, below: number, way?: number];
  const quad = (normal: number[], ...[a, b, c, d]: [Corner, Corner, Corner, Corner]) =>
    [a, b, c, a, c, d].forEach(([x, y, z, along, below, way = below]) => {
      place.push(x, y, z);
      face.push(...normal);
      glow.push(along, below / reach, way);
    });
  tops.slice(1).forEach(([x1, y1], i) => {
    const [x0, y0] = tops[i];
    const long = Math.hypot(x1 - x0, y1 - y0);
    const flat = (x1 - x0) / long; // The way to a steep crest is shorter than the height below it.
    quad([0, 0, 1], [x0, 0, near, 0, y0, y0 * flat], [x1, 0, near, 0, y1, y1 * flat], [x1, y1, near, y1 / highest, 0], [x0, y0, near, y0 / highest, 0]);
    quad([(y0 - y1) / long, flat, 0], [x0, y0, near, 1, FAR], [x1, y1, near, 1, FAR], [x1, y1, far, 1, FAR], [x0, y0, far, 1, FAR]);
  });
  const [x, y] = tops.at(-1)!;
  quad([1, 0, 0], [x, 0, near, 0, y], [x, 0, far, 0, y], [x, y, far, y / highest, 0], [x, y, near, y / highest, 0]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(place, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(face, 3));
  geometry.setAttribute('glow', new THREE.Float32BufferAttribute(glow, 3));
  return { geometry, base };
};

const build = (solid: Solid, height: number) => {
  const { geometry, base } = (solid.area ? createRidge : createBlock)(solid, height);
  const mesh = new THREE.Mesh(geometry, polish(solid.color, { fade: solid.grows ? 0.006 : 0.016 }));
  mesh.position.set(base.x, base.y, 0);
  mesh.frustumCulled = false;
  return mesh;
};

export interface SolidsHandle {
  /** The size is that of the drawing. It may differ from the canvas, which grows with the page. */
  set: (solids: Solid[], size: { width: number; height: number }) => void;
  /** Lets the blocks grow. Until then, only the base is there. */
  start: () => void;
  /** Lights these blocks and dims the others. */
  highlight: (keys: string[] | null) => void;
  look: (x: number, y: number) => void;
  remove: () => void;
}

export const createSolids = (canvas: HTMLCanvasElement): SolidsHandle => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera();
  camera.position.z = 200;
  const shear = new THREE.Matrix4();

  let items: { solid: Solid; mesh: THREE.Mesh<THREE.BufferGeometry, Polish>; clock: number; light: number }[] = [];
  let solids: Solid[] = [];
  let lit: string[] | null = null;
  let started = false;
  let size = { width: 1, height: 1 };
  const lean = { ...REST };
  const goal = { ...REST };

  /** Takes everything out and gives back what throws it away: after the new parts are built, or the shader would go with the old ones. */
  const clear = () => {
    const old = items;
    items = [];
    old.forEach(({ mesh }) => scene.remove(mesh));
    return () => old.forEach(({ mesh }) => {
      mesh.geometry.dispose();
      mesh.material.dispose();
    });
  };
  const rebuild = () => {
    const clocks = new Map(items.map((item) => [item.solid.key, item.clock]));
    const dispose = clear();
    let place = 0;
    items = solids.map((solid) => {
      const mesh = build(solid, size.height);
      scene.add(mesh);
      const clock = clocks.get(solid.key) ?? (solid.grows ? -0.05 * place++ : GROW_TIME);
      return { solid, mesh, clock, light: 1 };
    });
    return dispose;
  };

  const view = addView({
    canvas,
    scene,
    camera,
    update: (delta) => {
      let settled = true;
      const jump = reducedMotion.matches;

      lean.x = jump ? goal.x : approach(lean.x, goal.x, 7, delta);
      lean.y = jump ? goal.y : approach(lean.y, goal.y, 7, delta);
      if (Math.abs(lean.x - goal.x) + Math.abs(lean.y - goal.y) > 0.002) settled = false;
      Object.assign(camera, { left: 0, right: size.width, top: size.height, bottom: 0, near: 0, far: 400 });
      camera.updateProjectionMatrix();
      const far = camera.position.z;
      shear.set(1, 0, -lean.x, -lean.x * far, 0, 1, -lean.y, -lean.y * far, 0, 0, 1, 0, 0, 0, 0, 1);
      camera.projectionMatrix.multiply(shear);
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

      items.forEach((item) => {
        const { mesh, solid } = item;
        if (started && item.clock < GROW_TIME) {
          item.clock = jump ? GROW_TIME : item.clock + delta;
          settled = false;
        }
        if (solid.grows) {
          const grown = 1 - (1 - clamp(item.clock / GROW_TIME)) ** 3;
          mesh.visible = grown > 0.001;
          mesh.scale.set(solid.grows === 'right' ? grown : 1, solid.grows === 'up' ? grown : 1, 1);
        }
        const light = !lit || !solid.grows ? 1 : lit.includes(solid.key) ? 1.05 : 0.42;
        item.light = jump ? light : approach(item.light, light, 11, delta);
        if (Math.abs(item.light - light) > 0.004) settled = false;
        mesh.material.uniforms.uLight.value = item.light;
      });
      return !settled;
    },
  });

  return {
    set: (next, area) => {
      solids = next;
      size = area;
      const dispose = rebuild();
      void view.prepare(scene);
      dispose();
    },
    start: () => {
      started = true;
      view.wake();
    },
    highlight: (keys) => {
      lit = keys;
      view.wake();
    },
    look: (x, y) => {
      if (reducedMotion.matches) return;
      goal.x = REST.x + x * 0.32;
      goal.y = REST.y - y * 0.18;
      view.wake();
    },
    remove: () => {
      view.remove();
      clear()();
    },
  };
};
