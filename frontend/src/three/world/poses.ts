import { AGENTS } from '../../lib/agents';
import { clamp, smooth } from '../kit';
import { DOOR, around, landingAngle, landingStep, stepHeight } from './spiral';
import { DOOR_FROM, belowText } from './store';
import type { WorldState } from './store';

/** Where the camera stands (around the middle axis), what it looks at, and where that point sits on the screen. */
export interface Pose {
  angle: number;
  radius: number;
  height: number;
  x: number;
  y: number;
  z: number;
  /** Moves the subject away from the middle, in parts of the screen: right and down are positive. */
  shiftX: number;
  shiftY: number;
  fov: number;
  /** 0 is the first screen, 1 the light at the door. In dark mode this is the first light of the morning. */
  dawn: number;
}

const degrees = (value: number) => (value * Math.PI) / 180;

/** Where an agent's object stands on its landing. */
export const objectPlace = (landing: number) => around(landingAngle(landing) + degrees(4), 3.05, stepHeight(landingStep(landing)));

/** Beside a landing, looking along the stairs that lead on from it: the stairs on the right, open sky on the left. */
const beside = (landing: number, out: number, back: number, up: number, aim: number): Omit<Pose, 'shiftX' | 'shiftY' | 'dawn'> => {
  const object = objectPlace(landing);
  const along = landingAngle(landing);
  const x = object.x + Math.cos(along) * out + Math.sin(along) * back;
  const z = object.z + Math.sin(along) * out - Math.cos(along) * back;
  const turn = Math.atan2(z, x) - along;
  return {
    angle: along + Math.atan2(Math.sin(turn), Math.cos(turn)),
    radius: Math.hypot(x, z),
    height: object.y + up,
    x: object.x,
    y: object.y + aim,
    z: object.z,
    fov: 34,
  };
};

const climbPoses = (tall: boolean): Pose[] => [
  tall
    ? { angle: degrees(90), radius: 51, height: 3, x: 0, y: 8, z: 0, shiftX: 0, shiftY: 0.24, fov: 36, dawn: 0 }
    : { angle: degrees(90), radius: 34, height: 3.1, x: 0, y: 7.4, z: 0, shiftX: 0.2, shiftY: -0.012, fov: 34, dawn: 0 },
  ...AGENTS.map((_, landing) => ({
    ...beside(landing, tall ? 4 : 2.7, tall ? 7.4 : 4.4, tall ? 1.7 : 1.55, 0.95),
    shiftX: tall ? 0 : 0.2,
    shiftY: tall ? -0.205 : 0.02, // On upright screens between the top bar and the text.
    dawn: 0.06 + landing * 0.085,
  })),
  { ...beside(DOOR, tall ? 1.6 : 1.2, tall ? 11.5 : 7.4, 1.5, 1.25), shiftX: tall ? 0 : 0.17, shiftY: tall ? -0.175 : 0.02, dawn: 1 },
];

const POSES = { wide: climbPoses(false), tall: climbPoses(true) };

const blend = (from: Pose, to: Pose, amount: number): Pose => {
  const result = { ...from };
  for (const key of Object.keys(from) as (keyof Pose)[]) result[key] = from[key] + (to[key] - from[key]) * amount;
  return result;
};

export const isUpright = (width: number, height: number) => width < height * 0.9;

/** Width and height are those of the window in pixels of the design: on large screens the page grows. */
export const poseFor = ({ view, progress, textEnd }: WorldState, width: number, height: number): Pose => {
  const tall = isUpright(width, height);
  const poses = tall ? POSES.tall : POSES.wide;

  if (view === 'landing') {
    const place = clamp(progress, 0, poses.length - 1);
    const from = Math.min(poses.length - 2, Math.floor(place));
    const { middle, distance } = belowText(textEnd);
    const start = tall && from === 0 ? { ...poses[0], radius: distance, shiftY: middle - 0.5 } : poses[from];
    // The camera waits a little at each agent, so that there is time to read, and longer at the rocket, which lights its
    // engine then. From the last one it leaves when the charts have almost passed: the bright door would glare around them.
    const wait = from === AGENTS.length ? DOOR_FROM - from - 0.1 : AGENTS[from - 1]?.model === 'rocket' ? 0.34 : 0.1;
    return blend(start, poses[from + 1], smooth((place - from - wait) / (0.9 - wait)));
  }

  if (view === 'login' || view === 'signup' || view === 'reset') {
    const angle = degrees({ login: 84, signup: 62, reset: 73 }[view]);
    if (!tall) {
      const tight = clamp((1280 - width) / 256); // The form leaves less room, so the stairs move aside and back.
      return { angle, radius: 12.5 + 2 * tight, height: 1.75, x: 0.2, y: 2.35, z: 0.6, shiftX: 0.2 + 0.11 * tight, shiftY: 0.04, fov: 34, dawn: 0.1 };
    }
    // On upright screens the form covers everything but a strip at the top. On phones only the first landing fits in there.
    const strip = height - { login: 741, signup: 866, reset: 591 }[view];
    const room = clamp((strip - 110) / 250);
    return {
      angle, radius: 36 + (Math.min(36, (11.25 * height) / Math.max(1, strip)) - 36) * room, height: 4.6 - 1.6 * room, x: 0, y: 2.5 - 0.2 * room, z: 0,
      shiftX: 0.38 - 0.2 * room, shiftY: -0.424 + ((strip * 0.52) / height - 0.076) * room, fov: 34, dawn: 0.1,
    };
  }

  // Inside the app only the band behind the page title is free, so the subject sits up there on the right.
  // The height of the picture decides how large things look, so tall windows need more distance.
  const away = clamp(height / 900, 0.8, 1.6);
  const shiftX = tall ? 0.18 : Math.min(0.32, 0.5 - 222 / width);
  if (view === 'dashboard') {
    const { x, y, z } = objectPlace(DOOR);
    const back = away * (tall ? 45 : 25.5);
    return { ...beside(DOOR, back * 0.26, back, back * 0.17, 0), x, y, z, shiftX, shiftY: -0.5 + (tall ? 134 : Math.min(214, height * 0.4)) / height, dawn: 0.34 };
  }
  const landing = AGENTS.findIndex((agent) => agent.id === view);
  const room = AGENTS[landing].model === 'rocket' ? 1.22 : 1; // It rises when its agent works.
  const back = away * (tall ? 2.85 : 1.95) * room;
  return { ...beside(landing, 2.8 * back, 4.6 * back, 1.5 * back, 0.95), shiftX, shiftY: -0.5 + (tall ? 122 : Math.min(182, height * 0.36)) / height, dawn: 0.06 + landing * 0.06 };
};
