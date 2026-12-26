import * as THREE from 'three';
import {
  COIN, GOLD, INK, SNOW, STEEL, ball, box, clamp, custom, disc, glass, group, light, metal, mix, paint, part, pill, placed, plate, ring,
  slab, smooth, solid, turned,
} from '../kit';
import { COASTS } from './coasts';
import type { ModelFactory } from './types';

const FACING = [Math.PI / 2, 0, 0] as [number, number, number]; // Turns an upright disc towards the viewer.

/** Profile Analysis: a resume that is scanned while the agent reads. */
export const resume: ModelFactory = (accent) => {
  const ink = paint(INK, { coat: 0 });
  const text = paint(mix(INK, SNOW, 0.66), { coat: 0 });
  const line = (x: number, y: number, width: number, tall = 0.05, material: THREE.Material = text) =>
    part(box(width, tall, 0.03, 0.012), material, [x + width / 2, y, 0.045]);
  const level = (y: number, amount: number) => [line(0.1, y, 0.42, 0.04), line(0.1, y, 0.42 * amount, 0.045, paint(accent))];
  const clip = custom('clip', () => {
    const points = [
      [0.11, -0.1, 0.075], [0.11, 0.16, 0.075], [0.075, 0.25, 0.06], [0, 0.285, 0.02], [-0.075, 0.25, -0.03], [-0.11, 0.16, -0.055],
      [-0.11, -0.2, -0.055], [-0.07, -0.29, -0.055], [0, -0.32, -0.055], [0.07, -0.29, -0.055], [0.11, -0.2, -0.055],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 90, 0.018, 10);
  });
  const inner = custom('clip inner', () => {
    const points = [
      [-0.055, 0.12, 0.075], [-0.055, -0.14, 0.075], [-0.03, -0.2, 0.075], [0.028, -0.225, 0.075], [0.085, -0.2, 0.075], [0.11, -0.1, 0.075],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 50, 0.018, 10);
  });
  const beam = group(
    part(box(1.46, 0.022, 0.03, 0.01), light('#ffe2bd'), [0, 0, 0.12]),
    part(custom('beam', () => new THREE.PlaneGeometry(1.4, 0.42)), glass(accent, 0.4), [0, 0.21, 0.11])
  );
  const sheets = solid('resume',
    part(plate(1.3, 1.74, 0.035, 0.05), paint(accent), [0.15, 0.06, -0.15], [0, 0, -0.12]),
    part(plate(1.3, 1.74, 0.03, 0.05), paint(mix(SNOW, INK, 0.12), { coat: 0 }), [0.05, 0.02, -0.07], [0, 0, -0.045]),
    part(plate(1.3, 1.74, 0.05, 0.05), paint(SNOW, { rough: 0.62, coat: 0 })),
    part(plate(0.36, 0.42, 0.04, 0.04), paint(accent), [-0.33, 0.52, 0.035]),
    part(ball(0.075), paint(SNOW), [-0.33, 0.585, 0.06]),
    part(custom('shoulders', () => new THREE.SphereGeometry(0.13, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.95, 0.5)), paint(SNOW), [-0.33, 0.345, 0.055]),
    line(-0.05, 0.63, 0.44, 0.085, ink),
    line(-0.05, 0.505, 0.32, 0.045, metal(GOLD)),
    line(-0.05, 0.4, 0.38, 0.03),
    line(-0.52, 0.2, 1.04, 0.012, metal(GOLD)),
    line(-0.52, 0.09, 0.3, 0.055, ink), line(-0.52, -0.02, 0.5), line(-0.52, -0.12, 0.44), line(-0.52, -0.22, 0.5),
    line(-0.52, -0.37, 0.26, 0.055, ink), line(-0.52, -0.48, 0.5), line(-0.52, -0.58, 0.38), line(-0.52, -0.68, 0.46),
    line(0.1, 0.09, 0.24, 0.055, ink), ...level(-0.02, 0.9), ...level(-0.14, 0.7), ...level(-0.26, 0.82),
    line(0.1, -0.42, 0.24, 0.055, ink), line(0.1, -0.53, 0.42), line(0.1, -0.63, 0.34),
    placed(group(part(clip, metal(GOLD)), part(inner, metal(GOLD))), [0.42, 0.78, 0], [0, 0, 0.06])
  );
  return {
    object: placed(group(sheets, beam), [0, 0, 0], [0.04, -0.42, 0.05]),
    update: ({ time, busy }) => {
      beam.visible = busy > 0.02;
      beam.position.y = Math.cos(time * 2.4) * 0.78;
      beam.scale.set(busy, 1, 1);
    },
  };
};

/** Job Search: a magnifying glass that circles while it searches. */
export const magnifier: ModelFactory = (accent) => {
  const rim: [number, number][] = [
    [0.53, -0.07], [0.6, -0.085], [0.645, -0.075], [0.665, -0.045], [0.66, -0.012], [0.652, 0], [0.66, 0.012], [0.665, 0.045],
    [0.645, 0.075], [0.61, 0.088], [0.595, 0.078], [0.565, 0.078], [0.55, 0.086], [0.53, 0.07], [0.522, 0], [0.53, -0.07],
  ];
  const handle: [number, number][] = [
    [0, -1.62], [0.075, -1.615], [0.125, -1.57], [0.145, -1.49], [0.142, -1.36], [0.122, -1.18], [0.098, -1.02], [0.085, -0.92], [0.085, -0.88],
  ];
  const ferrule: [number, number][] = [
    [0.09, -0.92], [0.1, -0.915], [0.103, -0.89], [0.094, -0.875], [0.094, -0.85], [0.103, -0.835], [0.103, -0.81], [0.088, -0.795], [0.07, -0.76],
    [0.058, -0.7], [0.058, -0.64],
  ];
  const tool = solid('magnifier',
    placed(part(turned('rim', rim, 128), metal(GOLD)), [0, 0, 0], FACING),
    part(ring(0.58, 0.012), paint(accent, { rough: 0.3, coat: 1 }), [0, 0, 0.079]),
    part(custom('lens', () => new THREE.SphereGeometry(0.535, 64, 32).scale(1, 1, 0.16)), glass('#dfe9f2', 0.07)),
    part(turned('ferrule', ferrule), metal(GOLD)),
    part(turned('handle', handle), paint(accent, { rough: 0.34, coat: 1 })),
    part(ring(0.137, 0.008), metal(GOLD), [0, -1.4, 0], FACING)
  );
  tool.rotation.z = Math.PI / 4.2;
  const object = placed(group(tool), [-0.28, 0.32, 0]);
  return {
    object: placed(group(object), [0, 0, 0], [0.08, -0.3, 0], 1.02),
    update: ({ time, busy }) => {
      object.position.set(-0.28 + Math.sin(time * 3) * 0.16 * busy, 0.32 + Math.cos(time * 3) * 0.14 * busy, 0);
    },
  };
};

/** Points with a sharp back, as on old maps. Each half of a point catches the light differently. */
const spikes = (count: number, long: number, wide: number, high: number, start = 0) => {
  const corners: number[] = [];
  for (let i = 0; i < count; i++) {
    const turn = start + (i / count) * Math.PI * 2;
    const at = (angle: number, radius: number, y: number) => [Math.sin(angle) * radius, y, -Math.cos(angle) * radius];
    const [top, tip, left, right] = [[0, high, 0], at(turn, long, 0), at(turn - Math.PI / 4, wide, 0), at(turn + Math.PI / 4, wide, 0)];
    corners.push(...top, ...tip, ...left, ...top, ...right, ...tip);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
  geometry.computeVertexNormals();
  return geometry;
};

/** Many small marks around a dial, as one shape. */
const ticks = (count: number, skip: number, radius: number, length: number, width: number) => {
  const mark = new THREE.BoxGeometry(width, 0.012, length);
  const [places, normals] = [mark.attributes.position, mark.attributes.normal];
  const position: number[] = [];
  const normal: number[] = [];
  const index: number[] = [];
  const point = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < count; i++) {
    if (skip && i % skip === 0) continue;
    const turn = -(i / count) * Math.PI * 2;
    const start = position.length / 3;
    for (let k = 0; k < places.count; k++) {
      position.push(...point.fromBufferAttribute(places, k).setZ(places.getZ(k) - radius).applyAxisAngle(up, turn).toArray());
      normal.push(...point.fromBufferAttribute(normals, k).applyAxisAngle(up, turn).toArray());
    }
    for (let k = 0; k < mark.index!.count; k++) index.push(start + mark.index!.getX(k));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setIndex(index);
  return geometry;
};

/** Career Planner: a compass whose needle looks for the direction. */
export const compass: ModelFactory = (accent) => {
  const casing: [number, number][] = [
    [0, -0.15], [0.74, -0.15], [0.86, -0.12], [0.935, -0.05], [0.95, 0.02], [0.945, 0.05], [0.925, 0.065], [0.925, 0.085], [0.945, 0.1],
    [0.945, 0.135], [0.92, 0.16], [0.875, 0.165], [0.85, 0.145], [0.84, 0.09],
  ];
  const half = (length: number) => custom(`needle ${length}`, () => {
    const geometry = new THREE.BufferGeometry();
    const [tip, left, right, top] = [[0, 0, -length], [-0.07, 0, 0], [0.07, 0, 0], [0, 0.035, 0]];
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([...top, ...tip, ...left, ...top, ...right, ...tip], 3));
    geometry.computeVertexNormals();
    return geometry;
  });
  const needle = solid('needle',
    part(half(0.6), paint('#d2553a', { rough: 0.3, coat: 1 })),
    part(half(0.46), metal(STEEL), [0, 0, 0], [0, Math.PI, 0]),
    part(disc(0.05, 0.06, 0.02), metal(GOLD), [0, 0.03, 0])
  );
  needle.position.y = 0.165;
  const body = solid('compass',
    part(turned('casing', casing), metal(GOLD)),
    part(disc(0.845, 0.03, 0.008), paint(accent, { rough: 0.32, coat: 1 }), [0, 0.085, 0]),
    part(custom('ticks fine', () => ticks(72, 6, 0.775, 0.05, 0.008)), paint(SNOW), [0, 0.103, 0]),
    part(custom('ticks main', () => ticks(12, 0, 0.765, 0.085, 0.018)), metal(GOLD), [0, 0.104, 0]),
    part(disc(0.69, 0.03, 0.01), paint(SNOW, { coat: 0.4 }), [0, 0.1, 0]),
    part(ring(0.69, 0.009), metal(GOLD), [0, 0.113, 0], FACING),
    part(ring(0.44, 0.004), paint(INK, { coat: 0 }), [0, 0.116, 0], FACING),
    part(custom('rose small', () => spikes(4, 0.42, 0.1, 0.02, Math.PI / 4)), metal(STEEL, 0.3, true), [0, 0.116, 0]),
    part(custom('rose', () => spikes(4, 0.62, 0.115, 0.034)), metal(GOLD, 0.24, true), [0, 0.117, 0]),
    part(custom('dome', () => new THREE.SphereGeometry(0.87, 64, 20, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.13, 1)), glass('#e6eef2', 0.03), [0, 0.12, 0]),
    placed(group(part(disc(0.075, 0.1, 0.02), metal(GOLD)), part(custom('crown', () => new THREE.CylinderGeometry(0.1, 0.1, 0.07, 20)), metal(GOLD, 0.3, true), [0, 0.07, 0])), [0, 0, -0.98], [-Math.PI / 2, 0, 0]),
    part(ring(0.15, 0.028), metal(GOLD), [0, 0, -1.2], FACING)
  );
  return {
    object: placed(group(placed(group(body, needle), [0, -0.08, 0.05], [1.08, 0, 0])), [0, 0, 0], [0, -0.32, 0.06]),
    update: ({ time, energy, busy }) => {
      const wander = Math.sin(time * 0.9) * 0.35 + Math.sin(time * 2.1) * 0.12;
      needle.rotation.y = 0.6 + wander * (0.5 + energy) + Math.sin(time * 5) * 0.9 * busy;
    },
  };
};

/** Fire without an outline: dense in the middle, nothing at the edge. */
const createFlame = () => {
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPower: { value: 0 } },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying float vDown;
      varying vec3 vNormal2, vView;
      void main() {
        vDown = -position.y;
        vec3 place = position;
        place.x += sin(position.y * 9.0 + uTime * 21.0) * 0.025 * vDown;
        place.z += cos(position.y * 8.0 + uTime * 17.0) * 0.025 * vDown;
        vec4 view = modelViewMatrix * vec4(place, 1.0);
        vNormal2 = normalize(normalMatrix * normal);
        vView = normalize(-view.xyz);
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uPower;
      varying float vDown;
      varying vec3 vNormal2, vView;
      void main() {
        float body = pow(clamp(abs(dot(vNormal2, vView)), 0.0, 1.0), 1.6);
        float fade = pow(1.0 - clamp(vDown, 0.0, 1.0), 1.25);
        vec3 color = mix(vec3(1.0, 0.3, 0.06), vec3(1.0, 0.86, 0.62), clamp(body * fade * 1.5, 0.0, 1.0));
        gl_FragColor = vec4(color * 1.7, body * fade * uPower);
      }`,
    transparent: true, depthWrite: false,
  });
  const shape: [number, number][] = [[0.12, 0], [0.165, -0.1], [0.175, -0.24], [0.15, -0.46], [0.1, -0.7], [0.045, -0.9], [0, -1]];
  return { flame: part(turned('flame', shape.map(([x, y]) => [x, y]), 40), material), uniforms: material.uniforms };
};

/** Auto Apply: a rocket. Its engine runs while an application is on its way. */
export const rocket: ModelFactory = (accent) => {
  const hull: [number, number][] = [
    [0.235, -0.62], [0.268, -0.6], [0.31, -0.46], [0.345, -0.28], [0.366, -0.08], [0.37, 0.1], [0.36, 0.28], [0.336, 0.46], [0.3, 0.61], [0.268, 0.7],
  ];
  const nose: [number, number][] = [[0.265, 0.705], [0.225, 0.81], [0.17, 0.93], [0.11, 1.03], [0.055, 1.095], [0.018, 1.125], [0, 1.13]];
  const bell: [number, number][] = [[0.12, -0.58], [0.13, -0.66], [0.165, -0.74], [0.205, -0.8], [0.195, -0.805], [0.15, -0.74], [0.11, -0.66]];
  const fin = () => new THREE.Shape()
    .moveTo(0, 0.2).bezierCurveTo(0.16, 0.08, 0.34, -0.1, 0.37, -0.58).bezierCurveTo(0.27, -0.42, 0.14, -0.34, -0.04, -0.33).closePath();
  const lacquer = paint(accent, { rough: 0.32, coat: 1 });
  const fins = [0, 1, 2, 3].map((i) => {
    const holder = group(part(slab('fin', fin, 0.055, 0.022), lacquer, [0.31, -0.24, 0]));
    holder.rotation.y = (i * Math.PI) / 2 + Math.PI / 4;
    return holder;
  });
  const { flame, uniforms } = createFlame();
  flame.position.y = -0.77;
  const seam = (y: number, radius: number) => part(ring(radius, 0.0045), paint(mix(INK, SNOW, 0.35), { coat: 0 }), [0, y, 0], FACING);
  const body = solid('rocket',
    part(turned('hull', hull), paint(SNOW, { rough: 0.3, coat: 1 })),
    part(turned('nose', nose), lacquer),
    part(ring(0.268, 0.014), metal(GOLD), [0, 0.702, 0], FACING),
    part(ring(0.358, 0.012), metal(GOLD), [0, -0.2, 0], FACING),
    part(ring(0.249, 0.018), metal(GOLD), [0, -0.61, 0], FACING),
    seam(0.52, 0.322), seam(-0.42, 0.321),
    part(turned('bell', bell), metal(INK, 0.3)),
    part(ring(0.13, 0.026), metal(GOLD), [0, 0.2, 0.352], [-0.03, 0, 0]),
    part(custom('window', () => new THREE.SphereGeometry(0.13, 36, 20).scale(1, 1, 0.32)), paint('#18202e', { rough: 0.08, coat: 1 }), [0, 0.2, 0.345]),
    ...fins
  );
  const nozzle = placed(new THREE.Object3D(), [0, -0.8, 0]);
  const ship = group(body, flame, nozzle);
  return {
    object: placed(group(placed(ship, [0, 0, 0], [0.12, 0.5, -0.42], 0.94)), [0, 0, 0]),
    nozzle,
    update: ({ time, energy, busy, done, flight }) => {
      if (flight) {
        // It stands on its fins. In the air it keeps its balance with small movements.
        const { lift, shake } = flight;
        const sway = Math.min(1, lift * 1.4);
        flame.visible = false;
        ship.rotation.set(
          Math.sin(time * 1.3) * 0.022 * sway + Math.sin(time * 71) * 0.004 * shake,
          0.5,
          Math.sin(time * 0.97 + 1) * 0.03 * sway + Math.sin(time * 83) * 0.004 * shake
        );
        ship.position.set(Math.sin(time * 91) * 0.004 * shake, Math.sin(time * 1.7) * 0.024 * sway + Math.sin(time * 77) * 0.004 * shake, 0);
        return;
      }
      const thrust = Math.max(energy * 0.55, busy, done);
      flame.visible = thrust > 0.03;
      uniforms.uTime.value = time;
      uniforms.uPower.value = Math.min(1, thrust * 1.6);
      flame.scale.set(1, thrust * (0.95 + Math.sin(time * 41) * 0.07 + Math.sin(time * 23) * 0.05), 1);
      ship.position.set(
        Math.sin(time * 47) * 0.008 * busy + done * 0.14,
        Math.sin(time * 1.6) * 0.03 + Math.sin(time * 53) * 0.008 * busy + done * 0.24,
        0
      );
    },
  };
};

/** Job Tracker: a cabinet with a drawer that opens. */
export const cabinet: ModelFactory = (accent) => {
  const body = paint(accent, { rough: 0.36, coat: 0.9 });
  const front = paint(mix(accent, SNOW, 0.16), { rough: 0.36, coat: 0.9 });
  const dark = paint(mix(accent, INK, 0.72), { coat: 0 });
  const folder = (color: string, tab: number) => group(
    part(box(0.84, 0.32, 0.014, 0.006), paint(color, { coat: 0.2 })),
    part(box(0.2, 0.06, 0.014, 0.006), paint(color, { coat: 0.2 }), [tab, 0.185, 0])
  );
  const drawer = (y: number, sheets: string[]) => placed(
    solid(`drawer ${sheets.length}`,
      part(box(1.02, 0.485, 0.055, 0.02), front, [0, 0, 0.505]),
      part(box(0.94, 0.28, 0.86, 0.02), dark, [0, -0.07, 0.04]),
      // A frame with a name card, and the handle below it.
      part(plate(0.3, 0.13, 0.02, 0.016), metal(GOLD), [0, 0.105, 0.538]),
      part(box(0.25, 0.085, 0.02, 0.005), paint(SNOW, { coat: 0 }), [0, 0.105, 0.542]),
      part(pill(0.019, 0.3), metal(GOLD), [0, -0.085, 0.588], [0, 0, Math.PI / 2]),
      part(pill(0.013, 0.05), metal(GOLD), [-0.12, -0.085, 0.555], FACING),
      part(pill(0.013, 0.05), metal(GOLD), [0.12, -0.085, 0.555], FACING),
      ...sheets.map((color, i) => placed(folder(color, -0.28 + (i % 3) * 0.28), [0, 0.09, 0.4 - i * 0.085]))
    ),
    [0, y, 0]
  );
  const drawers = [drawer(0.525, [SNOW, GOLD, SNOW, accent, SNOW, GOLD, SNOW]), drawer(0, [SNOW]), drawer(-0.525, [SNOW])];
  const foot = (x: number, z: number) => part(disc(0.05, 0.09, 0.01, 0.038), metal(GOLD), [x, -0.9, z]);
  const corpus = solid('cabinet',
    part(box(1.14, 0.06, 0.98, 0.02), body, [0, 0.815, -0.02]),
    part(box(1.14, 0.06, 0.98, 0.02), body, [0, -0.815, -0.02]),
    part(box(0.055, 1.66, 0.98, 0.018), body, [-0.543, 0, -0.02]),
    part(box(0.055, 1.66, 0.98, 0.018), body, [0.543, 0, -0.02]),
    part(box(1.1, 1.62, 0.04, 0.01), body, [0, 0, -0.48]),
    part(box(1.06, 0.03, 0.9, 0.005), dark, [0, 0.262, -0.02]),
    part(box(1.06, 0.03, 0.9, 0.005), dark, [0, -0.262, -0.02]),
    foot(-0.47, 0.38), foot(0.47, 0.38), foot(-0.47, -0.42), foot(0.47, -0.42)
  );
  return {
    object: placed(group(corpus, ...drawers), [0, 0, 0], [0.16, -0.52, 0], 0.94),
    update: ({ time, energy, busy, done }) => {
      const open = Math.max(0.42, energy, done);
      drawers[0].position.z = 0.44 * open * (1 - busy) + (0.24 + Math.sin(time * 4) * 0.2) * busy;
      drawers[1].position.z = (0.24 + Math.sin(time * 4 + 2.1) * 0.2) * busy;
      drawers[2].position.z = (0.24 + Math.sin(time * 4 + 4.2) * 0.2) * busy;
    },
  };
};

/* ---------- Rejection Analyzer ---------- */

/** One jigsaw piece. Each side is flat (0), has a knob (1) or a hole (-1): bottom, right, top, left. */
const jigsaw = (sides: number[]) => () => {
  const corners = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
  const outline = new THREE.Shape().moveTo(-0.5, -0.5);
  sides.forEach((knob, side) => {
    const [ax, ay] = corners[side];
    const [bx, by] = corners[(side + 1) % 4];
    if (knob) {
      const at = (along: number, out: number): [number, number] =>
        [ax + (bx - ax) * along + (by - ay) * out * knob, ay + (by - ay) * along - (bx - ax) * out * knob];
      const bend = (...points: [number, number][]) => outline.bezierCurveTo(...at(...points[0]), ...at(...points[1]), ...at(...points[2]));
      outline.lineTo(...at(0.36, 0));
      bend([0.43, 0], [0.445, 0.03], [0.42, 0.075]);
      bend([0.355, 0.17], [0.4, 0.27], [0.5, 0.27]);
      bend([0.6, 0.27], [0.645, 0.17], [0.58, 0.075]);
      bend([0.555, 0.03], [0.57, 0], [0.64, 0]);
    }
    outline.lineTo(bx, by);
  });
  return outline;
};

/** Rejection Analyzer: a puzzle whose missing piece finds its place. */
export const puzzle: ModelFactory = (accent) => {
  const piece = (key: string, sides: number[], material: THREE.Material, x: number, y: number) =>
    part(slab(`jigsaw ${key}`, jigsaw(sides), 0.24, 0.022), material, [x, y, 0]);
  const missing = piece('c', [-1, 0, 0, 1], metal(COIN, 0.36), 0.5, 0.5);
  const object = group(
    piece('a', [0, 1, -1, 0], paint(accent, { rough: 0.34, coat: 1 }), -0.5, -0.5),
    piece('b', [0, 0, 1, -1], paint(SNOW, { rough: 0.34, coat: 1 }), 0.5, -0.5),
    piece('d', [1, -1, 0, 0], paint(mix(INK, SNOW, 0.07), { rough: 0.34, coat: 1 }), -0.5, 0.5),
    missing
  );
  return {
    object: placed(group(placed(object, [-0.06, -0.08, 0], undefined, 0.84)), [0, 0, 0], [0.1, -0.44, 0.04]),
    update: ({ time, energy, busy, done }) => {
      const loose = 1 - smooth(Math.max(energy, done, busy * (0.5 + Math.sin(time * 3.2) * 0.5)));
      missing.position.set(0.5 + loose * 0.24, 0.5 + loose * (0.24 + Math.sin(time * 1.7) * 0.04), loose * 0.34);
      missing.rotation.set(loose * 0.16, loose * 0.3, loose * -0.24);
    },
  };
};

/* ---------- Industry News ---------- */

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

/** Draws the land in white on black and gives it to the graphics card in the form that `draw` makes of it. */
const createMap = (width: number, land: string, sea: string, net: string, soft = 0) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = width / 2;
  const context = canvas.getContext('2d')!;
  context.fillStyle = sea;
  context.fillRect(0, 0, width, width / 2);
  context.strokeStyle = net;
  context.lineWidth = width / 1700;
  context.beginPath();
  for (let i = 0; i < 24; i++) context.rect((i / 24) * width, -5, width, width);
  for (let i = 1; i < 12; i++) context.rect(-5, (i / 12) * (width / 2), width + 10, width);
  context.stroke();
  const outline = new Path2D();
  COASTS.split('.').forEach((shape) => {
    for (let i = 0; i < shape.length; i += 4) {
      const [a, b, c, d] = [0, 1, 2, 3].map((k) => LETTERS.indexOf(shape[i + k]));
      const [x, y] = [((a * 64 + b) / 4095) * width, ((c * 64 + d) / 4095) * (width / 2)];
      if (i) outline.lineTo(x, y);
      else outline.moveTo(x, y);
    }
    outline.closePath();
  });
  if (soft) context.filter = `blur(${soft}px)`;
  context.fillStyle = context.strokeStyle = land;
  context.lineJoin = 'round';
  context.lineWidth = width / 900;
  context.fill(outline);
  context.stroke(outline);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
};

/** Land of polished bronze on a dark, lacquered sea. */
const earth = (land: string) =>
  custom(`earth ${land}`, () => {
    const map = createMap(2048, land, '#294566', '#4d6885');
    map.colorSpace = THREE.SRGBColorSpace;
    // Green is roughness and blue is metal.
    const surface = createMap(1024, 'rgb(0,84,255)', 'rgb(0,88,0)', 'rgb(0,88,0)');
    const height = createMap(1024, '#ffffff', '#000000', '#000000', 1.2);
    const geometry = new THREE.SphereGeometry(0.82, 96, 64);
    geometry.userData.material = new THREE.MeshPhysicalMaterial({
      map, roughnessMap: surface, metalnessMap: surface, roughness: 1, metalness: 1, bumpMap: height, bumpScale: 5, clearcoat: 0.5, clearcoatRoughness: 0.14,
    });
    return geometry;
  });

/** Industry News: the world, with the latest page in orbit. */
export const globe: ModelFactory = (accent) => {
  const shape = earth(mix(accent, GOLD, 0.4));
  const sphere = part(shape, shape.userData.material);
  const text = paint(mix(INK, SNOW, 0.6), { coat: 0 });
  const page = solid('page',
    part(plate(0.36, 0.46, 0.025, 0.02), paint(SNOW, { coat: 0.3 })),
    part(box(0.28, 0.05, 0.016, 0.006), paint(INK, { coat: 0 }), [0, 0.165, 0.014]),
    part(box(0.13, 0.15, 0.016, 0.006), paint(accent), [-0.075, 0.03, 0.014]),
    ...[0.085, 0.04, -0.005].map((y) => part(box(0.12, 0.016, 0.016, 0.005), text, [0.08, y, 0.014])),
    ...[-0.09, -0.13, -0.17].map((y) => part(box(0.28, 0.016, 0.016, 0.005), text, [0, y, 0.014]))
  );
  const orbit = group(part(ring(1.08, 0.009), metal(GOLD), [0, 0, 0], FACING), page);
  orbit.rotation.set(0.34, 0, -0.3);
  const axis = placed(group(
    sphere,
    part(pill(0.022, 0.1), metal(GOLD), [0, 0.86, 0]),
    part(pill(0.022, 0.1), metal(GOLD), [0, -0.86, 0])
  ), [0, 0, 0], [0.1, 0, -0.41]);
  return {
    object: placed(group(axis, orbit), [0, 0, 0], [0.12, 0, 0], 0.93),
    update: ({ time, energy, busy }) => {
      sphere.rotation.y = -1.9 + time * 0.12 + energy * 0.5;
      const turn = 0.8 + time * 0.32 + busy * Math.sin(time * 2);
      page.position.set(Math.sin(turn) * 1.08, 0, Math.cos(turn) * 1.08);
      page.rotation.y = -orbit.rotation.y + clamp(Math.sin(turn)) * 0.3;
    },
  };
};
