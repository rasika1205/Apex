import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  COIN, GOLD, INK, LAMP, SNOW, STEEL, approach, ball, box, brushedBox, clamp, createGlow, createWash, custom, disc, glass, group, light, metal, mix, paint,
  part, pill, placed, plate, random, ring, silver, slab, smooth, solid, turned,
} from '../kit';
import type { ModelFactory } from './types';

const FACING = [Math.PI / 2, 0, 0] as [number, number, number]; // Turns an upright disc towards the viewer.

/* ---------- The brand: steps with a small light that climbs them ---------- */

/** Three steps of brushed silver with the light on top. On hover the light climbs again. */
export const stairs: ModelFactory = () => {
  const heights = [0.46, 0.92, 1.38];
  const steps = heights.map((height, i) =>
    placed(group(
      part(brushedBox(0.62, height, 0.96, 0.02), silver(), [0, height / 2 - 0.84, 0]),
      // The front edge of each step stands out a little and hides a lamp.
      part(brushedBox(0.68, 0.075, 0.99, 0.016), silver(), [-0.03, height - 0.84, 0]),
      placed(createWash(LAMP, 0.94, 0.42), [-0.312, height - 1.085, 0], [0, -Math.PI / 2, 0]),
      placed(createWash(LAMP, 0.62, 0.42, 0.35), [0, height - 1.085, 0.482])
    ), [(i - 1) * 0.62, 0, 0]));
  const climber = group(part(ball(0.18), light('#ffd9b0')), createGlow(LAMP, 1.1, 0.8));
  let climbed = 2;
  let resting = true;
  return {
    object: placed(group(placed(group(solid('stairs', ...steps), climber), [0, -0.02, 0])), [0, 0, 0], [0.3, 0.62, 0]),
    update: ({ delta, energy }) => {
      if (energy < 0.02) resting = true;
      else if (resting) {
        resting = false;
        climbed = 0;
      }
      climbed = Math.min(2, climbed + delta * 2.6);
      const from = Math.min(1, Math.floor(climbed));
      const way = climbed - from;
      const ground = heights[from] + (heights[from + 1] - heights[from]) * smooth(way * 1.4);
      climber.position.set((from + way - 1) * 0.62, ground - 0.84 + 0.3 + Math.sin(way * Math.PI) * 0.2, 0);
    },
  };
};

/** Waiting: stairs without an end, and the light keeps going. */
export const climb: ModelFactory = () => {
  const count = 5;
  const steps = Array.from({ length: count }, () =>
    group(part(brushedBox(0.54, 0.1, 0.92, 0.022), silver()), part(box(0.46, 0.016, 0.012, 0.005), light('#ffc692'), [0, -0.022, 0.462])));
  const climber = group(part(ball(0.11), light('#ffd9b0')), createGlow(LAMP, 0.95, 0.8));
  return {
    object: placed(group(...steps, climber), [0, 0, 0], [0.26, -0.44, 0]),
    update: ({ time }) => {
      const beat = (time * 1.2) % 1;
      steps.forEach((step, i) => {
        const place = i - 1.5 - beat;
        step.position.set(place * 0.5, place * 0.42 - 0.2, 0);
        step.scale.setScalar(smooth(Math.min(i + 1 - beat, count - i + beat - 1)));
      });
      // The light glides over the steps while they pass below it.
      climber.position.set(Math.sin(time * 1.7) * 0.04 - 0.25, 0.22 + Math.sin(beat * Math.PI * 2) * 0.045, 0);
    },
  };
};

/* ---------- The guide who answers in the career chat ---------- */

export const guide: ModelFactory = (accent) => {
  const face = light('#a5ecff');
  const eyes = [-0.24, 0.24].map((x) => part(pill(0.075, 0.11), face, [x, 0.05, 0.545]));
  const smile = part(ring(0.13, 0.024, 2), face, [0, -0.08, 0.55], [0, 0, Math.PI + 0.57]);
  const cap = group(
    part(disc(0.46, 0.3, 0.05, 0.43), paint(accent), [0, 0.15, 0]),
    part(ring(0.455, 0.036), metal(GOLD), [0, 0.03, 0], FACING),
    part(ball(0.06), metal(GOLD), [0, 0.33, 0])
  );
  const head = group(
    part(box(1.34, 1.04, 0.98, 0.36), paint(SNOW, { rough: 0.3 })),
    part(plate(1.04, 0.64, 0.1, 0.27), paint('#10131a', { rough: 0.16 }), [0, -0.01, 0.47]),
    ...eyes,
    smile,
    placed(part(disc(0.17, 0.12, 0.04), paint(accent)), [-0.7, 0, 0], [0, 0, Math.PI / 2]),
    placed(part(disc(0.17, 0.12, 0.04), paint(accent)), [0.7, 0, 0], [0, 0, Math.PI / 2]),
    placed(cap, [0.1, 0.47, 0], [0.04, 0, -0.14])
  );
  const bow = custom('bow', () => new THREE.ConeGeometry(0.13, 0.24, 12).rotateZ(Math.PI / 2));
  const object = group(
    placed(head, [0, 0.1, 0]),
    part(disc(0.3, 0.2, 0.05), paint(INK), [0, -0.52, 0]),
    part(disc(0.62, 0.34, 0.14, 0.44), paint(accent), [0, -0.76, 0]),
    part(bow, metal(GOLD), [-0.12, -0.6, 0.44]),
    part(bow, metal(GOLD), [0.12, -0.6, 0.44], [0, 0, Math.PI]),
    part(ball(0.06), metal(GOLD), [0, -0.6, 0.45])
  );
  let turnX = 0;
  let turnY = 0;
  return {
    object: placed(object, [0, 0, 0], [0.04, -0.18, 0], 0.97),
    update: ({ time, delta, energy, busy, done, failed, look }) => {
      const goalY = look.x * 0.5 * (1 - busy) + Math.sin(time * 1.3) * 0.35 * busy;
      const goalX = look.y * 0.28 * (1 - busy) - 0.2 * busy + 0.22 * failed;
      turnY = approach(turnY, goalY, 7, delta);
      turnX = approach(turnX, goalX, 7, delta);
      const nod = done * Math.sin(time * 9) * 0.1;
      head.rotation.set(turnX + nod, turnY, Math.sin(time * 0.9) * 0.03);
      head.position.y = 0.1 + Math.sin(time * 1.8) * 0.018 + energy * 0.03;
      const blink = time % 3.7 < 0.13 ? 0.12 : 1;
      eyes.forEach((eye, i) => {
        eye.scale.y = blink * (1 - busy * (0.35 + 0.35 * Math.sin(time * 7 + i * 1.6)));
        eye.position.x = (i ? 0.24 : -0.24) + turnY * 0.1;
      });
      smile.scale.setScalar(1 - busy * 0.45 + energy * 0.12);
    },
  };
};

/* ---------- Sign-in ---------- */

export const lock: ModelFactory = (accent) => {
  const steel = metal(STEEL, 0.2);
  const shackle = solid('shackle',
    part(ring(0.32, 0.072, Math.PI), steel, [0, 0.28, 0]),
    part(custom('shackle leg', () => new THREE.CylinderGeometry(0.072, 0.072, 0.56, 28)), steel, [-0.32, 0, 0]),
    part(custom('shackle leg short', () => new THREE.CylinderGeometry(0.072, 0.072, 0.28, 28)), steel, [0.32, 0.14, 0])
  );
  const object = group(
    placed(shackle, [0, 0.2, 0]),
    solid('lock', part(plate(1.16, 0.98, 0.42, 0.13, 0.045), paint(accent, { rough: 0.32, coat: 1 }), [0, -0.28, 0]),
    part(plate(1.04, 0.86, 0.03, 0.09, 0.008), paint(mix(accent, INK, 0.12), { rough: 0.32, coat: 1 }), [0, -0.28, 0.21]),
    part(disc(0.1, 0.03, 0.008), metal(GOLD), [-0.32, 0.215, 0]),
    part(disc(0.1, 0.03, 0.008), metal(GOLD), [0.32, 0.215, 0]),
    placed(part(disc(0.2, 0.05, 0.018), metal(GOLD)), [0, -0.27, 0.23], FACING),
    part(ring(0.155, 0.006), metal(INK), [0, -0.27, 0.256]),
    placed(part(disc(0.048, 0.02, 0.004), paint('#0b0c0f', { coat: 0 })), [0, -0.235, 0.252], FACING),
    part(box(0.042, 0.12, 0.02, 0.008), paint('#0b0c0f', { coat: 0 }), [0, -0.3, 0.252]))
  );
  return {
    object: placed(group(placed(object, [0, 0, 0])), [0, 0, 0], [0.12, -0.42, 0], 1.04),
    update: ({ time, energy, busy, done }) => {
      const open = Math.max(done, energy * 0.35, busy * (0.25 + Math.sin(time * 8) * 0.12));
      shackle.position.y = 0.2 + open * 0.22;
    },
  };
};

/** A visitor pass, for people who sign up. */
export const pass: ModelFactory = (accent) => {
  const strap = (side: number) => part(box(0.1, 0.72, 0.03, 0.012), paint(mix(accent, INK, 0.35), { coat: 0 }), [side * 0.17, 1.06, -0.02], [0, 0, side * -0.46]);
  const card = solid('pass',
    part(plate(1.16, 1.42, 0.09, 0.16), paint(SNOW), [0, -0.12, 0]),
    part(plate(1.0, 0.3, 0.04, 0.09), paint(accent), [0, 0.36, 0.05]),
    placed(part(disc(0.25, 0.05, 0.02), paint(mix(accent, SNOW, 0.5))), [0, -0.06, 0.055], FACING),
    part(ball(0.09), paint(accent), [0, -0.02, 0.09]),
    part(pill(0.085, 0.1), paint(accent), [0, -0.19, 0.075], [0, 0, Math.PI / 2]),
    part(box(0.66, 0.08, 0.04, 0.02), paint(mix(accent, INK, 0.4)), [0, -0.46, 0.055]),
    part(box(0.42, 0.06, 0.04, 0.02), paint(mix(accent, SNOW, 0.5)), [0, -0.61, 0.055]),
    part(box(0.26, 0.13, 0.12, 0.04), metal(GOLD), [0, 0.66, 0]),
    strap(-1),
    strap(1)
  );
  return {
    object: placed(group(placed(card, [0, -0.12, 0], undefined, 0.92)), [0, 0, 0], [0.05, -0.4, 0.04]),
    update: ({ time, energy, busy, done }) => {
      card.rotation.y = done * Math.PI * 2 * smooth(done) + busy * Math.sin(time * 5) * 0.3;
      card.rotation.z = Math.sin(time * 1.4) * (0.03 + energy * 0.05);
    },
  };
};

export const envelope: ModelFactory = (accent) => {
  const front = () => new THREE.Shape()
    .moveTo(-0.82, 0.54).lineTo(0, -0.1).lineTo(0.82, 0.54).lineTo(0.82, -0.56).lineTo(-0.82, -0.56).closePath();
  const flapShape = () => new THREE.Shape().moveTo(-0.8, 0).lineTo(0.8, 0).lineTo(0.05, -0.68).lineTo(-0.05, -0.68).closePath();
  const flap = group(
    part(slab('flap', flapShape, 0.05, 0.015), paint(mix(accent, SNOW, 0.55))),
    placed(part(disc(0.135, 0.05, 0.02), metal(GOLD)), [0, -0.55, 0.045], FACING),
    part(slab('seal star', star(0.075, 0.034), 0.03, 0.006), metal(COIN), [0, -0.55, 0.075])
  );
  const letter = group(
    part(plate(1.36, 0.98, 0.04, 0.06), paint(SNOW)),
    part(box(0.9, 0.07, 0.03, 0.012), paint(accent), [-0.1, 0.28, 0.02]),
    part(box(1.06, 0.05, 0.03, 0.012), paint(STEEL), [0, 0.12, 0.02]),
    part(box(1.06, 0.05, 0.03, 0.012), paint(STEEL), [0, 0, 0.02])
  );
  const object = group(
    part(plate(1.64, 1.12, 0.06, 0.08), paint(mix(accent, INK, 0.25)), [0, 0, -0.08]),
    letter,
    part(slab('envelope front', front, 0.07, 0.02), paint(accent, { rough: 0.36 }), [0, 0, 0.07]),
    placed(flap, [0, 0.55, 0.12])
  );
  return {
    object: placed(group(object), [0, 0, 0], [0.1, -0.36, 0.05]),
    update: ({ time, energy, busy, done }) => {
      const open = Math.max(done, busy * 0.5, energy * 0.35);
      flap.rotation.x = -smooth(open * 1.6) * 2.75;
      letter.position.y = smooth((open - 0.35) / 0.65) * 0.52;
      object.position.set(0, -done * 0.18 + Math.sin(time * 6) * busy * 0.05, 0);
    },
  };
};

/* ---------- Work, money, results ---------- */

export const briefcase: ModelFactory = (accent) => ({
  object: placed(
    solid('briefcase',
      part(box(1.6, 1.08, 0.52, 0.16), paint(accent, { rough: 0.36 }), [0, -0.14, 0]),
      part(box(1.64, 0.5, 0.56, 0.16), paint(mix(accent, INK, 0.32), { rough: 0.36 }), [0, 0.18, 0]),
      part(box(0.24, 0.24, 0.1, 0.04), metal(GOLD), [0, -0.06, 0.27]),
      part(ring(0.27, 0.06, Math.PI), paint(INK), [0, 0.44, 0])
    ),
    [0, -0.02, 0], [0.18, -0.46, 0], 0.96
  ),
});

const folded = () => {
  const nose = [0, 0, 1.12];
  const left = [-0.88, 0.2, -0.82];
  const right = [0.88, 0.2, -0.82];
  const tailLeft = [-0.13, 0.14, -0.72];
  const tailRight = [0.13, 0.14, -0.72];
  const keel = [0, -0.34, -0.62];
  const faces = [nose, tailLeft, left, nose, right, tailRight, nose, keel, tailLeft, nose, tailRight, keel];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(faces.flat(), 3));
  const colors = [SNOW, SNOW, STEEL, STEEL].flatMap((hex) => Array.from({ length: 3 }, () => new THREE.Color(hex).toArray()).flat());
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
};

const paper = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.5, flatShading: true });

/** An application that has been sent. */
export const plane: ModelFactory = (accent) => {
  const trail = [0, 1, 2].map((i) => part(box(0.05, 0.05, 0.34 - i * 0.06, 0.02), light(accent), [(i - 1) * 0.3, -0.1 - (i % 2) * 0.12, -1.02 - (i % 2) * 0.12]));
  const craft = group(part(custom('paper plane', folded), paper), ...trail);
  return {
    object: placed(group(placed(craft, [0, 0, 0], [0.62, 0.8, 0.3], 0.96)), [0, 0.02, 0]),
    update: ({ time, energy, busy, done }) => {
      const go = Math.max(energy, busy, done);
      craft.position.set(Math.sin(time * 1.3) * 0.03 + go * 0.1, Math.sin(time * 1.9) * 0.05 + go * 0.08, 0);
      craft.rotation.z = 0.3 + Math.sin(time * 1.1) * 0.08 + go * 0.18;
      trail.forEach((line, i) => (line.scale.z = 0.5 + go * (0.8 + Math.sin(time * 14 + i * 2) * 0.4)));
    },
  };
};

/** A speech bubble in one piece. The tail points down, to the left or to the right. */
const bubble = (width: number, height: number, side: 1 | -1) => () => {
  const [x, y, r] = [width / 2, height / 2, Math.min(width, height) * 0.36];
  const at = (px: number, py: number): [number, number] => [px * side, py];
  const outline = new THREE.Shape().moveTo(...at(x - r, -y));
  outline.quadraticCurveTo(...at(x, -y), ...at(x, -y + r));
  outline.lineTo(...at(x, y - r));
  outline.quadraticCurveTo(...at(x, y), ...at(x - r, y));
  outline.lineTo(...at(-x + r, y));
  outline.quadraticCurveTo(...at(-x, y), ...at(-x, y - r));
  outline.lineTo(...at(-x, -y + r));
  outline.quadraticCurveTo(...at(-x, -y), ...at(-x + r, -y));
  outline.lineTo(...at(x - r - 0.3, -y));
  outline.quadraticCurveTo(...at(x - r - 0.12, -y - 0.06), ...at(x - r + 0.04, -y - 0.2));
  outline.quadraticCurveTo(...at(x - r + 0.03, -y - 0.08), ...at(x - r, -y));
  return outline;
};

export const talk: ModelFactory = (accent) => {
  const dots = [-0.21, 0, 0.21].map((x) => part(ball(0.058), metal(GOLD), [x, 0, 0.1]));
  const front = group(part(slab('bubble front', bubble(0.98, 0.64, 1), 0.2, 0.045), paint(SNOW, { rough: 0.36, coat: 1 })), ...dots);
  const back = part(slab('bubble back', bubble(1.24, 0.82, -1), 0.22, 0.05), paint(accent, { rough: 0.34, coat: 1 }));
  return {
    object: placed(group(placed(back, [-0.2, 0.32, -0.14]), front), [0, 0, 0], [0.08, -0.36, 0], 0.98),
    update: ({ time, energy, busy }) => {
      const go = Math.max(energy, busy);
      front.position.set(0.32, -0.36 + Math.sin(time * 1.7) * 0.03, 0.24 + go * 0.08);
      dots.forEach((dot, i) => (dot.position.y = Math.max(0, Math.sin(time * 6 - i * 0.9)) * 0.12 * go));
    },
  };
};

const star = (outer: number, inner: number) => () => {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 ? inner : outer;
    const turn = Math.PI / 2 + (i * Math.PI) / 5;
    if (i) shape.lineTo(Math.cos(turn) * radius, Math.sin(turn) * radius);
    else shape.moveTo(Math.cos(turn) * radius, Math.sin(turn) * radius);
  }
  return shape.closePath() as THREE.Shape;
};

export const medal: ModelFactory = (accent) => {
  const coin = group(
    placed(part(disc(0.62, 0.18, 0.06), metal(COIN)), [0, 0, 0], FACING),
    part(ring(0.5, 0.03), metal(SNOW), [0, 0, 0.09]),
    part(slab('star', star(0.36, 0.16), 0.1), metal('#f6dfb4'), [0, -0.01, 0.12])
  );
  return {
    object: placed(
      group(
        part(plate(0.36, 0.98, 0.07, 0.04), paint(accent), [-0.25, 0.56, -0.06], [0, 0, -0.42]),
        part(plate(0.36, 0.98, 0.07, 0.04), paint(mix(accent, INK, 0.3)), [0.25, 0.56, -0.12], [0, 0, 0.42]),
        placed(coin, [0, -0.32, 0])
      ),
      [0, 0, 0], [0.06, -0.34, 0], 0.98
    ),
    update: ({ time, energy }) => {
      coin.rotation.y = Math.sin(time * 1.2) * 0.12 + smooth(energy) * Math.PI * 2;
    },
  };
};

export const trophy: ModelFactory = (accent) => {
  const cup: [number, number][] = [
    [0, -0.28], [0.13, -0.27], [0.3, -0.14], [0.46, 0.12], [0.52, 0.42], [0.54, 0.72], [0.48, 0.72], [0.44, 0.42], [0.3, 0.02], [0, -0.1],
  ];
  const handle = (side: number) => part(ring(0.25, 0.052, Math.PI * 1.15), metal(COIN), [side * 0.5, 0.34, 0], [0, 0, side > 0 ? -1.8 : 1.35]);
  const badge = part(slab('star small', star(0.2, 0.09), 0.08), paint(SNOW), [0, 0.33, 0.49]);
  return {
    object: placed(
      group(
        solid('trophy',
          part(turned('cup', cup), metal(COIN)),
          handle(-1),
          handle(1),
          part(disc(0.09, 0.32, 0.02), metal(COIN), [0, -0.4, 0]),
          part(disc(0.3, 0.1, 0.03), metal(COIN), [0, -0.56, 0]),
          part(box(0.78, 0.26, 0.6, 0.05), paint(accent), [0, -0.74, 0])),
        badge
      ),
      [0, 0.04, 0], [0.12, -0.36, 0], 1.08
    ),
    update: ({ time, energy }) => {
      badge.rotation.y = smooth(energy) * Math.PI * 2;
      badge.position.z = 0.49 + Math.sin(time * 2) * 0.01;
    },
  };
};

export const coins: ModelFactory = () => {
  const pile = (x: number, z: number, count: number, seed: number) =>
    Array.from({ length: count }, (_, i) =>
      group(
        placed(part(disc(0.4, 0.13, 0.03), metal(COIN)), [x + (random(seed + i) - 0.5) * 0.05, -0.72 + i * 0.138, z + (random(seed + i + 50) - 0.5) * 0.05])
      ));
  const spinner = group(
    placed(part(disc(0.4, 0.12, 0.03), metal(COIN)), [0, 0, 0], FACING),
    part(ring(0.29, 0.022), metal('#f6dfb4'), [0, 0, 0.06]),
    part(ring(0.29, 0.022), metal('#f6dfb4'), [0, 0, -0.06])
  );
  return {
    object: placed(
      group(solid('coins', ...pile(-0.52, 0.02, 4, 1), ...pile(0.3, -0.28, 7, 20), ...pile(0.42, 0.52, 2, 40)), spinner),
      [0, 0, 0], [0.32, -0.3, 0], 1.02
    ),
    update: ({ time, energy, busy }) => {
      const go = Math.max(energy, busy);
      spinner.position.set(-0.5, 0.32 + Math.sin(time * 2) * 0.04 + go * 0.12, 0.04);
      spinner.rotation.y = time * (0.8 + go * 3);
    },
  };
};

/* ---------- The button for light and dark ---------- */

/** A ball, stretched and bent into a crescent. So it is round everywhere, also at its tips. */
const crescent = () => {
  const shape = mergeVertices(new THREE.SphereGeometry(1, 36, 56).deleteAttribute('uv').deleteAttribute('normal'));
  const places = shape.attributes.position;
  for (let i = 0; i < places.count; i++) {
    const [x, y, z] = [places.getX(i), places.getY(i), places.getZ(i)];
    const thick = 0.31 * (1 - 0.3 * y * y);
    const out = 0.96 + thick * (x - Math.sqrt(Math.max(0, 1 - y * y)));
    const turn = Math.PI + y * 2.05;
    places.setXYZ(i, Math.cos(turn) * out, Math.sin(turn) * out, z * 0.23);
  }
  shape.computeVertexNormals();
  return shape;
};

/** The sun, with the moon on its back. In light mode the object is turned round. */
export const sky: ModelFactory = () => {
  const rays = group(solid('rays', ...Array.from({ length: 8 }, (_, i) =>
    placed(group(part(pill(0.082, 0.2), paint(COIN, { rough: 0.3, glow: 0.42 }), [0, 0.82, 0])), [0, 0, 0], [0, 0, (i * Math.PI) / 4]))));
  const sun = group(part(ball(0.47), paint('#f2b75c', { rough: 0.34, glow: 0.34, coat: 1 })), rays, createGlow(LAMP, 2.5, 0.32));
  const moon = group(part(custom('moon', crescent), paint('#33435f', { rough: 0.3, coat: 1 }), [0.1, 0.08, 0], [0, 0, 0.68]));
  let spin = 0;
  return {
    object: placed(group(sun, moon), [0, 0, 0], [0.04, -0.2, 0]),
    update: ({ delta, energy, done }) => {
      // Each side is small when the other one takes its place, so nobody sees the change.
      const turn = smooth(done) * 2;
      sun.visible = turn < 1;
      moon.visible = !sun.visible;
      sun.rotation.y = turn * 1.4;
      sun.scale.setScalar(Math.max(0.01, 1 - turn));
      moon.rotation.y = (turn - 2) * 1.4;
      moon.scale.setScalar(Math.max(0.01, turn - 1));
      spin += delta * energy;
      rays.rotation.z = spin * 0.8;
    },
  };
};

/* ---------- Signs ---------- */

export const check: ModelFactory = () => {
  const mark = group(
    part(box(0.22, 0.52, 0.16, 0.07), paint(SNOW), [-0.29, -0.13, 0], [0, 0, 0.76]),
    part(box(0.22, 0.98, 0.16, 0.07), paint(SNOW), [0.14, 0.05, 0], [0, 0, -0.62])
  );
  return {
    object: placed(group(placed(part(disc(0.95, 0.28, 0.1), paint('#2aa876', { rough: 0.32, coat: 1 })), [0, 0, 0], FACING), mark), [0, 0, 0], [0.06, -0.38, 0]),
    update: ({ time, energy, done }) => {
      mark.position.z = 0.17 + Math.max(energy, done) * 0.08 + Math.sin(time * 2.2) * 0.01;
    },
  };
};

export const alert: ModelFactory = () => {
  const outline = () => new THREE.Shape()
    .moveTo(-0.76, -0.78).lineTo(0.76, -0.78).quadraticCurveTo(1.08, -0.78, 0.94, -0.5)
    .lineTo(0.19, 0.84).quadraticCurveTo(0, 1.1, -0.19, 0.84).lineTo(-0.94, -0.5).quadraticCurveTo(-1.08, -0.78, -0.76, -0.78) as THREE.Shape;
  const mark = group(part(pill(0.115, 0.42), paint(INK), [0, 0.12, 0]), part(ball(0.125), paint(INK), [0, -0.44, 0]));
  return {
    object: placed(group(part(slab('alert', outline, 0.3, 0.09), paint('#e2a23a', { rough: 0.34, coat: 1 })), placed(mark, [0, 0, 0.13])), [0, -0.04, 0], [0.06, -0.38, 0]),
  };
};

export const info: ModelFactory = (accent) => ({
  object: placed(
    group(
      placed(part(disc(0.95, 0.28, 0.1), paint(accent, { rough: 0.32 })), [0, 0, 0], FACING),
      part(ball(0.13), paint(SNOW), [0, 0.42, 0.16]),
      part(pill(0.115, 0.42), paint(SNOW), [0, -0.12, 0.14])
    ),
    [0, 0, 0], [0.06, -0.38, 0]
  ),
});

export const bulb: ModelFactory = () => {
  const shape: [number, number][] = [
    [0.24, -0.46], [0.25, -0.38], [0.29, -0.26], [0.4, -0.1], [0.52, 0.08], [0.59, 0.28], [0.58, 0.48], [0.5, 0.66], [0.37, 0.79], [0.2, 0.87], [0, 0.9],
  ];
  const glow = createGlow('#ffc77d', 2.1, 0.5);
  const thread = light('#ffe0ae');
  const filament = custom('filament', () => {
    const points = Array.from({ length: 41 }, (_, i) => {
      const along = i / 40;
      return new THREE.Vector3((along - 0.5) * 0.5, 0.36 + Math.sin(along * Math.PI) * 0.1 + Math.sin(along * Math.PI * 10) * 0.05, Math.cos(along * Math.PI * 10) * 0.04);
    });
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 160, 0.016, 8);
  });
  const wire = (side: number) => part(custom(`wire ${side}`, () =>
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.07, -0.42], [0.1, -0.1], [0.25, 0.36]].map(([x, y]) => new THREE.Vector3(x * side, y, 0))), 24, 0.011, 8)), metal(GOLD));
  return {
    object: placed(
      group(
        glow,
        part(filament, thread), wire(-1), wire(1),
        part(disc(0.1, 0.22, 0.03, 0.07), glass('#fff1dc', 0.3), [0, -0.32, 0]),
        part(turned('bulb', shape), glass('#ffe3b8', 0.2)),
        part(disc(0.265, 0.1, 0.03), metal(GOLD), [0, -0.48, 0]),
        solid('socket',
          ...[0, 1, 2].map((i) => part(ring(0.232, 0.034), metal(GOLD), [0, -0.565 - i * 0.075, 0], FACING)),
          part(disc(0.225, 0.26, 0.03, 0.225), metal(GOLD), [0, -0.63, 0]),
          part(disc(0.1, 0.1, 0.03, 0.17), paint(INK), [0, -0.79, 0], [Math.PI, 0, 0]))
      ),
      [0, 0.02, 0], [0.1, 0, -0.2]
    ),
    update: ({ time, energy }) => {
      glow.position.set(0, 0.36, 0);
      glow.material.opacity = 0.5 + energy * 0.45 + Math.sin(time * 2.4) * 0.05;
    },
  };
};

/** Skills against what the role needs. */
export const target: ModelFactory = (accent) => {
  const layer = (radius: number, color: string, z: number) => placed(part(disc(radius, 0.16, 0.04), paint(color, { rough: 0.36 })), [0, 0, z], FACING);
  const arrow = group(
    part(custom('arrow shaft', () => new THREE.CylinderGeometry(0.035, 0.035, 0.86, 10).rotateX(Math.PI / 2).translate(0, 0, 0.5)), metal(STEEL)),
    part(custom('arrow head', () => new THREE.ConeGeometry(0.085, 0.2, 10).rotateX(-Math.PI / 2).translate(0, 0, 0.06)), paint(INK)),
    part(box(0.24, 0.02, 0.24, 0.01), paint(LAMP), [0, 0, 0.88]),
    part(box(0.02, 0.24, 0.24, 0.01), paint(LAMP), [0, 0, 0.88])
  );
  return {
    object: placed(
      group(layer(0.96, accent, 0), layer(0.7, SNOW, 0.05), layer(0.45, accent, 0.1), layer(0.2, SNOW, 0.15), arrow),
      [-0.06, -0.04, -0.1], [0.12, -0.5, 0]
    ),
    update: ({ time, energy }) => {
      const away = smooth(energy < 0.5 ? energy * 2 : (1 - energy) * 2) * 0.5;
      arrow.position.set(0.03, 0.02, 0.24 + away);
      arrow.rotation.set(-0.14, 0.22, Math.sin(time * 1.5) * 0.02);
    },
  };
};

/** A plan with a route and a goal. */
export const route: ModelFactory = (accent) => {
  const width = 0.62;
  const fold = 0.42;
  const land = paint(SNOW, { coat: 0.2 });
  const park = paint(mix(accent, SNOW, 0.45), { coat: 0.2 });
  const road = paint(mix(SNOW, INK, 0.28), { coat: 0 });
  const dash = paint(accent, { rough: 0.3, coat: 1 });
  // Each part of the folded sheet carries its own piece of the map.
  const way: [number, number][][] = [[[-0.2, -0.42], [-0.08, -0.3], [0.05, -0.2], [0.2, -0.14]], [[-0.2, -0.1], [-0.06, -0.03], [0.08, 0.02], [0.2, 0.1]], [[-0.2, 0.17], [-0.07, 0.2]]];
  const panels = way.map((stops, i) =>
    placed(
      group(
        part(plate(width, 1.28, 0.03, 0.012), land),
        part(plate(0.24, 0.3, 0.012, 0.04, 0.003), park, [[-0.1, 0.36, 0.018], [0.1, -0.4, 0.018], [0.08, -0.34, 0.018]][i] as [number, number, number]),
        part(box(width - 0.01, 0.045, 0.012, 0.003), road, [0, [0.12, 0.42, -0.08][i], 0.012]),
        part(box(0.045, 1.24, 0.012, 0.003), road, [[0.14, -0.14, 0.02][i], 0, 0.012]),
        ...stops.map(([x, y]) => part(ball(0.04, 18), dash, [x, y, 0.024]))
      ),
      [(i - 1) * width * Math.cos(fold) * 0.985, 0, 0],
      [0, i % 2 ? -fold : fold, 0]
    ));
  const pin = group(
    part(turned('pin', [[0, 0], [0.03, 0.05], [0.09, 0.17], [0.165, 0.31], [0.2, 0.42], [0.2, 0.51], [0.17, 0.6], [0.1, 0.67], [0, 0.695]]), paint('#d2553a', { rough: 0.28, coat: 1 })),
    placed(part(disc(0.09, 0.05, 0.015), metal(COIN)), [0, 0.47, 0.185], FACING)
  );
  return {
    object: placed(group(solid('map', ...panels), pin), [0, -0.12, 0], [0.12, -0.3, 0], 1.04),
    update: ({ time, energy }) => {
      pin.position.set(0.62, 0.22 + Math.abs(Math.sin(time * 5)) * 0.2 * energy, 0.12);
    },
  };
};

/** The dashboard: all values on one dial. */
export const gauge: ModelFactory = (accent) => {
  const casing: [number, number][] = [
    [0, -0.12], [0.78, -0.12], [0.89, -0.08], [0.94, 0], [0.94, 0.06], [0.915, 0.1], [0.87, 0.105], [0.845, 0.085], [0.835, 0.04],
  ];
  const band = (from: number, to: number) => () => {
    const [a, b] = [Math.PI * from, Math.PI * to];
    return new THREE.Shape().absarc(0, 0, 0.68, a, b, false).absarc(0, 0, 0.53, b, a, true).closePath() as THREE.Shape;
  };
  const arc = (key: string, from: number, to: number, material: THREE.Material) => part(slab(`band ${key}`, band(from, to), 0.035, 0.01), material, [0, 0, 0.06]);
  const marks = Array.from({ length: 13 }, (_, i) => {
    const turn = Math.PI * (1.25 - (i / 12) * 1.5);
    const long = i % 3 === 0 ? 0.075 : 0.045;
    return part(box(long, i % 3 ? 0.01 : 0.018, 0.012, 0.003), paint(INK, { coat: 0 }), [Math.cos(turn) * (0.78 - long / 2), Math.sin(turn) * (0.78 - long / 2), 0.05], [0, 0, turn]);
  });
  const needle = group(
    part(custom('gauge needle', () => new THREE.ConeGeometry(0.036, 0.62, 4).scale(1, 1, 0.5).translate(0, 0.27, 0)), paint('#d2553a', { rough: 0.3, coat: 1, flat: true })),
    placed(part(disc(0.095, 0.07, 0.022), metal(GOLD)), [0, 0, 0.015], FACING)
  );
  return {
    object: placed(
      group(solid('gauge',
        placed(part(turned('gauge casing', casing), metal(GOLD)), [0, 0, 0], FACING),
        placed(part(disc(0.85, 0.03, 0.008), paint(SNOW, { coat: 0.4 })), [0, 0, 0.03], FACING),
        arc('low', 0.99, 1.25, paint(mix(INK, SNOW, 0.45))),
        arc('middle', 0.49, 0.97, paint(mix(accent, INK, 0.3), { rough: 0.34, coat: 1 })),
        arc('high', -0.25, 0.47, paint(accent, { rough: 0.34, coat: 1 })),
        ...marks,
        part(plate(0.36, 0.13, 0.02, 0.03, 0.005), metal(INK), [0, -0.46, 0.05]),
        part(plate(0.3, 0.07, 0.02, 0.015, 0.005), light('#ffd9b0'), [0, -0.46, 0.056])),
        placed(needle, [0, 0, 0.1]),
        placed(part(custom('gauge glass', () => new THREE.SphereGeometry(0.85, 64, 20, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.12, 1)), glass('#e6eef2', 0.03)), [0, 0, 0.1], FACING)
      ),
      [0, 0, 0], [0.08, -0.4, 0], 1.02
    ),
    update: ({ time, energy }) => {
      needle.rotation.z = -0.62 + Math.sin(time * 1.4) * 0.07 + smooth(energy) * Math.sin(time * 6) * 0.35;
    },
  };
};

/* ---------- News topics and companies ---------- */

export const laptop: ModelFactory = (accent) => ({
  object: placed(
    solid('laptop',
      part(box(1.76, 0.1, 1.1, 0.045), metal(STEEL), [0, -0.52, 0.22]),
      part(box(1.44, 0.02, 0.56, 0.008), paint(INK), [0, -0.462, 0.08]),
      placed(
        group(
          part(plate(1.7, 1.1, 0.07, 0.08), metal(STEEL)),
          part(plate(1.56, 0.96, 0.03, 0.04), paint('#10131a', { rough: 0.2 }), [0, 0, 0.035]),
          part(box(0.7, 0.07, 0.02, 0.008), light(accent), [-0.3, 0.26, 0.055]),
          part(box(0.98, 0.07, 0.02, 0.008), light(SNOW), [-0.16, 0.09, 0.055]),
          part(box(0.5, 0.07, 0.02, 0.008), light(LAMP), [-0.4, -0.08, 0.055]),
          part(box(0.82, 0.07, 0.02, 0.008), light(accent), [-0.24, -0.25, 0.055])
        ),
        [0, 0.06, -0.42], [-0.2, 0, 0]
      )
    ),
    [0, 0.04, 0], [0.2, -0.46, 0], 0.98
  ),
});

export const chip: ModelFactory = (accent) => {
  const pins = [0, 1, 2, 3].flatMap((side) =>
    [-0.42, -0.14, 0.14, 0.42].map((offset) => {
      const turn = (side * Math.PI) / 2;
      return part(
        box(0.1, 0.07, 0.34, 0.025), metal(GOLD),
        [Math.cos(turn) * offset + Math.sin(turn) * 0.78, -0.02, -Math.sin(turn) * offset + Math.cos(turn) * 0.78], [0, turn, 0]
      );
    }));
  const core = part(box(0.62, 0.12, 0.62, 0.05), paint(accent, { rough: 0.25, glow: 0.35 }), [0, 0.13, 0]);
  return {
    object: placed(group(solid('chip', part(box(1.36, 0.22, 1.36, 0.08), paint(INK, { rough: 0.32 })), ...pins), core), [0, 0, 0], [0.82, 0.6, 0]),
    update: ({ time, energy }) => {
      core.position.y = 0.13 + energy * 0.1 + Math.sin(time * 2) * 0.01;
    },
  };
};

const FACADES = ['#8794a8', '#b3a391', '#64767f', '#b48563', '#76877a', '#8f8291', '#515c6e'];

/** An office building. Every company name gives its own. */
export const tower: ModelFactory = (_accent, seed) => {
  const pick = (offset: number) => random(seed * 31 + offset);
  const color = FACADES[Math.floor(pick(1) * FACADES.length)];
  const width = 0.72 + pick(2) * 0.2;
  const height = 1.32 + pick(3) * 0.42;
  const side = pick(4) > 0.5 ? 1 : -1;
  const lowHeight = 0.5 + pick(5) * 0.4;
  const base = -0.92;
  const windows: THREE.Mesh[] = [];
  const addWindows = (x: number, wide: number, tall: number, front: number, offset: number) => {
    const columns = Math.max(2, Math.round(wide / 0.24));
    const rows = Math.floor((tall - 0.16) / 0.24);
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const isLit = pick(offset + row * 7 + column) > 0.42;
        windows.push(part(
          box(0.13, 0.14, 0.03, 0.012),
          isLit ? light('#ffd9a8') : paint(mix(color, INK, 0.7), { rough: 0.2 }),
          [x + (column - (columns - 1) / 2) * (wide / (columns + 0.25)), base + 0.24 + row * 0.24, front]
        ));
      }
    }
  };
  addWindows(-side * 0.2, width, height, 0.375, 100);
  addWindows(side * 0.52, 0.52, lowHeight, 0.355, 300);
  const roof = pick(6);
  const top = base + height;
  const crown = roof < 0.34
    ? [part(box(width * 0.6, 0.16, 0.44, 0.04), paint(mix(color, INK, 0.3)), [-side * 0.2, top + 0.07, 0])]
    : roof < 0.67
      ? [part(custom('mast', () => new THREE.CylinderGeometry(0.018, 0.028, 0.42, 8)), metal(STEEL), [-side * 0.2, top + 0.2, 0]), part(ball(0.045, 12), light(LAMP), [-side * 0.2, top + 0.42, 0])]
      : [part(custom('hip roof', () => new THREE.ConeGeometry(0.62, 0.34, 4).rotateY(Math.PI / 4)), paint(mix(color, INK, 0.35), { flat: true }), [-side * 0.2, top + 0.16, 0])];
  return {
    object: placed(
      solid(`tower ${seed}`,
        part(box(1.72, 0.09, 1.16, 0.02), paint(INK), [0, base - 0.02, 0]),
        part(box(1.64, 0.02, 1.08, 0.008), paint(mix(INK, SNOW, 0.2), { coat: 0 }), [0, base + 0.028, 0]),
        part(box(width, height, 0.72, 0.018), paint(color), [-side * 0.2, base + height / 2, 0]),
        part(box(0.52, lowHeight, 0.68, 0.018), paint(mix(color, SNOW, 0.35)), [side * 0.52, base + lowHeight / 2, 0]),
        ...windows,
        ...crown
      ),
      [0, 0.02, 0], [0.22, -0.52, 0], 0.98
    ),
  };
};

/** Used where a picture is missing: the door at the top of the stairs. */
export const door: ModelFactory = () => {
  const stone = paint(SNOW, { rough: 0.5, coat: 0.2 });
  const leaf = solid('leaf',
    part(box(0.74, 1.62, 0.045, 0.012), metal('#a8703f', 0.34), [0.37, 0, 0]),
    part(pill(0.013, 0.62), metal(COIN), [0.64, 0, 0.062]),
    part(box(0.02, 0.02, 0.05, 0.006), metal(COIN), [0.64, 0.24, 0.04]),
    part(box(0.02, 0.02, 0.05, 0.006), metal(COIN), [0.64, -0.24, 0.04])
  );
  const shine = part(custom('morning', () => {
    const geometry = new THREE.PlaneGeometry(0.78, 1.64, 1, 3);
    const colors = ['#ffe7c2', '#ffdca8', '#ffc98a', '#ffb673'].flatMap((hex) => [...new THREE.Color(hex).toArray(), ...new THREE.Color(hex).toArray()]);
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return geometry;
  }), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), [0, 0, -0.09]);
  return {
    object: placed(
      group(
        createGlow(LAMP, 2.3, 0.28),
        shine,
        solid('door frame', part(box(0.12, 1.88, 0.3, 0.016), stone, [-0.45, 0.02, 0]),
        part(box(0.12, 1.88, 0.3, 0.016), stone, [0.45, 0.02, 0]),
        part(box(1.02, 0.12, 0.3, 0.016), stone, [0, 0.9, 0]),
        part(box(1.24, 0.07, 0.62, 0.016), stone, [0, -0.86, 0.1]),
        part(box(1.42, 0.07, 0.8, 0.016), stone, [0, -0.93, 0.14])),
        placed(leaf, [-0.38, 0, 0.13])
      ),
      [0, 0.02, 0], [0.1, 0.42, 0], 1.04
    ),
    update: ({ energy, done }) => {
      leaf.rotation.y = -1.15 - clamp(Math.max(energy, done)) * 0.75;
    },
  };
};
