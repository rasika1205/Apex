import * as THREE from 'three';
import { AGENTS } from '../../lib/agents';
import { approach, smooth } from '../kit';
import { SPARK_TIME, STAND_TOP, createExhaust, createShadow, createSparks } from './exhaust';
import { objectPlace } from './poses';
import { landingStep } from './spiral';
import type { Hour } from './surroundings';

export const ROCKET = AGENTS.findIndex((agent) => agent.model === 'rocket');

/** On its way up the light touches the engine here, a little after it has left the landing. */
export const FIRE = landingStep(ROCKET) + 0.9;
/** The first step on which the light waits after that. */
export const BEYOND = landingStep(ROCKET) + 4;
/** The size of the rocket, its middle above the floor when it stands on its fins, and how far it rises. */
const SIZE = 0.82 * 0.94;
export const REST = 0.826;
export const RISES = 0.62;

/** How close the light is to the engine on its way, from 0 to 1. */
export const touchAt = (step: number) => smooth((step - landingStep(ROCKET)) / (FIRE - landingStep(ROCKET))) * (1 - smooth((step - FIRE) / 1.7));

interface Moment {
  time: number;
  delta: number;
  /** 1 in light mode, 0 in dark mode. */
  day: number;
}

/**
 * The engine of the rocket: it catches fire, lifts the rocket and holds it above its stand. When the fire goes out,
 * the rocket comes down first.
 */
export const createLaunch = (hour: Hour, grain: THREE.Texture) => {
  const place = objectPlace(ROCKET);
  const exhaust = createExhaust(hour, grain, place, ROCKET);
  const sparks = createSparks(place.y + STAND_TOP);
  const shadow = createShadow(place, SIZE);
  const lamp = new THREE.PointLight('#ff9448', 0, 6.5, 1.7);

  const mouth = new THREE.Vector3(place.x, place.y + 0.21, place.z);
  const down = new THREE.Vector3();
  const side = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  const toDrum = exhaust.mesh.matrixWorld.clone().invert();
  let burned = false;
  let since = 9; // Seconds since the fire caught.
  let flame = 0;
  let smoke = 0;
  let lift = 0;
  let rising = 0;

  return {
    objects: [exhaust.mesh, sparks.mesh, shadow.mesh, lamp],
    /** The mouth of the engine. */
    mouth,
    /** Moves the engine on, and tells how high the rocket is, and how much it shakes. */
    move: (burning: boolean, delta: number, cut: boolean) => {
      if (burning && !burned) since = cut ? 9 : 0;
      burned = burning;
      since += delta;
      if (cut) {
        flame = lift = smoke = burning ? 1 : 0;
        rising = 0;
      } else {
        const up = burning && since > 0.34; // It strains on its stand before it goes.
        // The rocket swings up a little too far and settles; on the way down it sinks onto its stand.
        const [pull, brake] = up ? [9, 3.7] : [6, 5];
        rising += ((up ? 1 : 0) - lift) * pull * delta - rising * brake * delta;
        lift = Math.max(0, lift + rising * delta);
        const wanted = burning ? 1 : lift > 0.05 ? 0.62 : 0;
        flame = approach(flame, wanted, burning ? 7 : wanted ? 2 : 6, delta);
        if (flame < 0.004 && !burning) flame = 0;
        smoke = approach(smoke, burning ? 1 : wanted * 0.5, burning ? 1.3 : 0.9, delta);
        if (smoke < 0.004 && !burning) smoke = 0;
      }
      return { lift, flash: Math.exp(-since * 5), shake: cut ? 0 : flame * (0.3 + 3 * Math.exp(-since * 2.4)) };
    },
    /** Draws the fire at the engine, wherever the rocket has taken it. */
    burn: (nozzle: THREE.Object3D, { time, delta, day }: Moment) => {
      nozzle.getWorldPosition(mouth);
      down.set(0, -1, 0).applyQuaternion(nozzle.getWorldQuaternion(turn));
      side.set(1, 0, 0).applyQuaternion(turn);
      const flicker = 1 + Math.sin(time * 31) * 0.07 + Math.sin(time * 47 + 1) * 0.05 + Math.sin(time * 12.7) * 0.05;
      lamp.position.copy(mouth).addScaledVector(down, 0.3);
      lamp.intensity = (13 * flame * flicker + 26 * Math.exp(-since * 7)) * (1 - day * 0.35);

      const { uniforms, mesh } = exhaust;
      mesh.visible = flame > 0 || smoke > 0;
      uniforms.uTime.value = time;
      uniforms.uShift.value = delta ? (uniforms.uShift.value + 0.618034) % 1 : 0;
      uniforms.uFlame.value = flame * (0.94 + flicker * 0.06);
      uniforms.uSmoke.value = smoke * (1 - day * 0.35);
      uniforms.uDay.value = day;
      uniforms.uMouth.value.copy(mouth).applyMatrix4(toDrum);
      uniforms.uDown.value.copy(down).transformDirection(toDrum);

      shadow.uniforms.uTurn.value.set(side.x, side.z).normalize();
      shadow.uniforms.uAmount.value = Math.max(0, 1 - lift * 2.2) * (1 - flame * 0.5);
      shadow.mesh.visible = shadow.uniforms.uAmount.value > 0;

      if (since <= delta) sparks.uniforms.uFrom.value.copy(mouth);
      sparks.mesh.visible = since < SPARK_TIME;
      sparks.uniforms.uSince.value = since;
    },
    alive: () => flame > 0 || smoke > 0.02,
  };
};
