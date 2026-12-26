import * as THREE from 'three';
import { unit } from '../../lib/unit';
import { approach, clamp, light, paint } from '../kit';
import { addView, surroundings } from '../stage';
import { polish, setGlow } from './polish';
import { NARROW } from './shapes';
import type { Point } from './shapes';
import type { Board, Tones } from './tones';

/**
 * A radar chart as a tilted board: the skills lie around it, the result stands on it as a thick plate.
 * The names around the board are ordinary text, so onLabels() tells the page where to put them.
 */

const TILT = -0.76;
const THICK = 0.09;

const board = (radii: number[]) => {
  const corners = radii.map((radius, i) => {
    const turn = Math.PI / 2 - (i / radii.length) * Math.PI * 2;
    return new THREE.Vector2(Math.cos(turn) * radius, Math.sin(turn) * radius);
  });
  return { corners, shape: new THREE.Shape(corners) };
};

export interface RadarHandle {
  set: (parts: number[], color: Tones, colors: Board) => void;
  start: () => void;
  highlight: (index: number | null) => void;
  look: (x: number, y: number) => void;
  remove: () => void;
}

export const createRadar = (canvas: HTMLCanvasElement, onLabels: (places: Point[]) => void): RadarHandle => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const scene = new THREE.Scene();
  scene.environment = surroundings;
  scene.environmentIntensity = 0.5;
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 30);
  scene.add(new THREE.HemisphereLight('#eeebe6', '#4b4038', 0.9));
  const lamp = new THREE.DirectionalLight('#fff6ea', 2.1);
  lamp.position.set(-2, 3, 4);
  const edge = new THREE.DirectionalLight('#ffb27a', 1.1);
  edge.position.set(4, 1, 1);
  scene.add(lamp, edge);

  const turn = new THREE.Group();
  scene.add(turn);
  const plate = new THREE.Group(); // Grows with the values.
  let own: { dispose: () => void }[] = [];
  let knobs: THREE.Mesh[] = [];
  let ends: THREE.Vector3[] = [];
  let size = { width: 1, height: 1 };
  let scale = 1;
  let clock = 0;
  let started = false;
  let lit: number | null = null;
  const lean = { x: 0, y: 0 };
  const goal = { x: 0, y: 0 };
  const spot = new THREE.Vector3();

  const view = addView({
    canvas,
    scene,
    camera,
    resize: (width, height) => {
      size = { width, height };
      scale = unit();
    },
    update: (delta) => {
      let settled = true;
      const jump = reducedMotion.matches;
      lean.x = jump ? goal.x : approach(lean.x, goal.x, 6, delta);
      lean.y = jump ? goal.y : approach(lean.y, goal.y, 6, delta);
      if (Math.abs(lean.x - goal.x) + Math.abs(lean.y - goal.y) > 0.004) settled = false;
      turn.rotation.set(TILT + lean.y * 0.16, 0, lean.x * 0.13);

      if (started && clock < 1) {
        clock = jump ? 1 : Math.min(1, clock + delta / 0.9);
        settled = false;
      }
      const grown = 1 - (1 - clamp(clock)) ** 3;
      plate.visible = grown > 0.001;
      plate.scale.set(grown, grown, 1);
      knobs.forEach((knob, i) => {
        const wanted = lit === i ? 1.7 : 1;
        const now = jump ? wanted : approach(knob.userData.size ?? 1, wanted, 12, delta);
        if (Math.abs(now - wanted) > 0.01) settled = false;
        knob.userData.size = now;
        knob.scale.set(now / Math.max(0.01, grown), now / Math.max(0.01, grown), now);
      });

      // Far enough away for the names around the board to fit into the picture. In a narrow one they stand
      // above and below their corners instead of beside them.
      camera.aspect = size.width / size.height;
      const names = (size.width / scale < NARROW ? 96 : 200) * scale;
      const room = Math.min(1, Math.max(0.5, (size.width - names) / size.width));
      const across = 1.02 / (Math.tan(((camera.fov / 2) * Math.PI) / 180) * camera.aspect * room);
      camera.position.z = Math.max(4.9, across);
      camera.position.y = 0;
      camera.lookAt(0, -0.02, 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      turn.updateMatrixWorld();
      onLabels(ends.map((end) => {
        spot.copy(end).applyMatrix4(turn.matrixWorld).project(camera);
        return [((spot.x + 1) / 2) * size.width, ((1 - spot.y) / 2) * size.height];
      }));
      return !settled;
    },
  });

  /** Gives back what throws the old parts away: after the new ones are built, or the shaders would go with them. */
  const clear = () => {
    const old = own;
    own = [];
    turn.clear();
    plate.clear();
    return () => old.forEach((thing) => thing.dispose());
  };

  return {
    set: (parts, color, { plate: face, rim, rings, spokes: thin, knob: bead }) => {
      const dispose = clear();
      const count = parts.length;
      const keep = <T extends { dispose: () => void }>(thing: T) => {
        own.push(thing);
        return thing;
      };
      const base = keep(new THREE.ExtrudeGeometry(board(Array(count).fill(1)).shape, { depth: 0.07, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3 }));
      const ground = new THREE.Mesh(base, paint(face, { rough: 0.38 }));
      ground.position.z = -0.09;
      turn.add(ground);

      [0.25, 0.5, 0.75, 1].forEach((radius) => {
        const line = keep(new THREE.BufferGeometry().setFromPoints(board(Array(count).fill(radius * 0.985)).corners));
        const loop = new THREE.LineLoop(line, keep(new THREE.LineBasicMaterial({ color: radius === 1 ? rim : rings })));
        loop.position.z = 0.004;
        turn.add(loop);
      });
      const { corners } = board(Array(count).fill(0.985));
      const spokes = keep(new THREE.BufferGeometry().setFromPoints(corners.flatMap((corner) => [new THREE.Vector2(), corner])));
      const lines = new THREE.LineSegments(spokes, keep(new THREE.LineBasicMaterial({ color: thin })));
      lines.position.z = 0.003;
      turn.add(lines);

      const result = board(parts.map((part) => Math.max(0.03, part)));
      const body = keep(new THREE.ExtrudeGeometry(result.shape, { depth: THICK, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.016, bevelOffset: -0.012, bevelSegments: 3 }));
      setGlow(body, () => 1);
      const solid = new THREE.Mesh(body, keep(polish(color, { spokes: count })));
      solid.position.z = 0.012;
      plate.add(solid);
      const ball = keep(new THREE.SphereGeometry(0.034, 18, 14));
      knobs = result.corners.map((corner) => {
        const knob = new THREE.Mesh(ball, light(bead));
        knob.position.set(corner.x, corner.y, THICK + 0.03);
        plate.add(knob);
        return knob;
      });
      turn.add(plate);

      // The plate stands higher than the board, so the names behind it move up.
      ends = board(Array(count).fill(1.1)).corners.map(({ x, y }) => new THREE.Vector3(x, y, Math.max(0, y) * 0.17));
      void view.prepare(scene);
      dispose();
    },
    start: () => {
      started = true;
      view.wake();
    },
    highlight: (index) => {
      lit = index;
      view.wake();
    },
    look: (x, y) => {
      if (reducedMotion.matches) return;
      goal.x = x;
      goal.y = y;
      view.wake();
    },
    remove: () => {
      view.remove();
      clear()();
    },
  };
};
