/**
 * The staircase in numbers. Angles are in radians around the middle axis and never wrap, so that
 * "further up" always means "a larger angle". Step 0 is the lowest one; every tenth step is a landing.
 */
const degrees = (value: number) => (value * Math.PI) / 180;

export const AGENT_COUNT = 7;
const FLIGHTS = AGENT_COUNT + 1; // One flight to each agent and one to the door.
const FLIGHT_LENGTH = 10; // Nine steps and a landing.
export const STEP_COUNT = FLIGHTS * FLIGHT_LENGTH;
export const DOOR = FLIGHTS - 1;

export const RISE = 0.17;
export const INNER = 1.25;
export const OUTER = 3.4;
const LANDING_OUTER = 4.35;
const LANDING_WIDTH = degrees(34);

const FIRST_LANDING = degrees(167);
const TURN = degrees(104);
export const STEP_WIDTH = (TURN - LANDING_WIDTH) / (FLIGHT_LENGTH - 1);

export const isLanding = (step: number) => step % FLIGHT_LENGTH === FLIGHT_LENGTH - 1;
export const landingAngle = (landing: number) => FIRST_LANDING + landing * TURN;
export const landingStep = (landing: number) => landing * FLIGHT_LENGTH + FLIGHT_LENGTH - 1;
export const stepHeight = (step: number) => (step + 1) * RISE;

export const stepAngle = (step: number) => {
  const flight = Math.floor(step / FLIGHT_LENGTH);
  const place = step - flight * FLIGHT_LENGTH;
  if (place === FLIGHT_LENGTH - 1) return landingAngle(flight);
  return landingAngle(flight - 1) + LANDING_WIDTH / 2 + (place + 0.5) * STEP_WIDTH;
};

export const around = (angle: number, radius: number, y: number) => ({
  x: Math.cos(angle) * radius,
  y,
  z: Math.sin(angle) * radius,
});

/* ---------- The smooth line under the steps ---------- */

const stepHalf = (step: number) => (isLanding(step) ? LANDING_WIDTH : STEP_WIDTH) / 2;
export const stepStart = (step: number) => stepAngle(step) - stepHalf(step);

const START = stepStart(0);
const END = stepAngle(STEP_COUNT - 1) + stepHalf(STEP_COUNT - 1);
const PIECE = degrees(0.5);

/** Heights of an even ramp from the water to the door. The underside, the wall and the handrail follow it. */
const ramp = (() => {
  const knots: [angle: number, height: number][] = [];
  for (let step = 0; step < STEP_COUNT; step++) {
    const flat = isLanding(step) ? (LANDING_WIDTH - STEP_WIDTH) / 2 : 0;
    if (flat) knots.push([stepAngle(step) - flat, stepHeight(step)]);
    knots.push([stepAngle(step) + flat, stepHeight(step)]);
  }
  const rough = (angle: number) => {
    if (angle <= knots[0][0]) return Math.max(0, knots[0][1] - ((knots[0][0] - angle) / STEP_WIDTH) * RISE);
    const next = knots.findIndex((knot) => knot[0] > angle);
    if (next < 0) return knots[knots.length - 1][1];
    const [from, to] = [knots[next - 1], knots[next]];
    return from[1] + ((to[1] - from[1]) * (angle - from[0])) / (to[0] - from[0]);
  };
  const count = Math.ceil((END - START) / PIECE) + 1;
  return Float32Array.from({ length: count }, (_, i) => {
    let sum = 0;
    for (let k = -4; k <= 4; k++) sum += rough(START + i * PIECE + k * degrees(2.2));
    return sum / 9;
  });
})();

export const rampHeight = (angle: number) => {
  const place = Math.min(ramp.length - 1.001, Math.max(0, (angle - START) / PIECE));
  const low = Math.floor(place);
  return ramp[low] + (ramp[low + 1] - ramp[low]) * (place - low);
};

/** 1 on a landing and 0 between two landings, with soft shoulders. */
const swell = (angle: number) => {
  const nearest = Math.min(FLIGHTS - 1, Math.max(0, Math.round((angle - FIRST_LANDING) / TURN)));
  const t = Math.min(1, Math.max(0, (LANDING_WIDTH / 2 + degrees(13) - Math.abs(angle - landingAngle(nearest))) / degrees(22)));
  return t * t * (3 - 2 * t);
};

/** The outer edge swings out around each landing. */
export const edgeRadius = (angle: number) => OUTER + (LANDING_OUTER - OUTER) * swell(angle);

/** The way of the light that climbs the stairs: over the middle of the steps, and around the object on a landing. "inside" leads it along the inner side instead. */
export const lightPlace = (step: number, inside = 0) => {
  if (step < 0) return around(START + step * STEP_WIDTH, 2.4, 0.5);
  const low = Math.min(STEP_COUNT - 2, Math.floor(step));
  const angle = stepAngle(low) + (stepAngle(low + 1) - stepAngle(low)) * (step - low);
  // The last landing has no object: there the light goes straight to the open door.
  const arrival = Math.max(0, step - (STEP_COUNT - 2));
  const outside = 2.4 + 1.5 * swell(angle) * (step > STEP_COUNT - 8 ? 0.3 : 1);
  return around(angle - 0.05 * arrival, outside + (1.8 - outside) * inside, rampHeight(angle) + 0.62 + arrival * 0.5);
};

/** On the landing page: the step that belongs to a scroll position from 0 to 8. */
export const stepAtProgress = (progress: number) =>
  Math.round(progress <= 1 ? progress * landingStep(0) : landingStep(0) + (progress - 1) * FLIGHT_LENGTH);
