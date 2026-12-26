import * as THREE from 'three';
import { approach, clamp, smooth } from '../kit';
import { FIRE, touchAt } from './launch';
import { objectPlace } from './poses';
import { AGENT_COUNT, STEP_COUNT, landingStep, lightPlace } from './spiral';
import { NOT_MIRRORED } from './surroundings';

const TRAIL = 180;

interface Moment {
  step: number;
  /** Steps in a second; negative on the way down. */
  speed: number;
  time: number;
  delta: number;
  still: boolean;
  day: number;
  /** 1 in the moment when it lights the engine. */
  flash: number;
}

interface Place {
  x: number;
  y: number;
  z: number;
}

const between = (from: Place, to: Place, part: number): Place =>
  part ? { x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part, z: from.z + (to.z - from.z) * part } : from;

/** Beside an agent the light leaves its way over the steps and circles around the object. */
const wayOf = (step: number, time: number): Place => {
  // From the rocket it leaves on the inner side, because on the outer side nobody would see it behind the rocket.
  const way = lightPlace(step, step > FIRE ? smooth((FIRE + 7 - step) / 4) : 0);
  const landing = Math.round((step + 1) / 10) - 1;
  if (landing < 0 || landing >= AGENT_COUNT) return way;
  const near = smooth(1.6 - Math.abs(step - landingStep(landing)) * 0.8);
  if (!near) return way;
  const middle = objectPlace(landing);
  const turn = time * 0.42 + landing * 2.2 + 2.6;
  return between(way, { x: middle.x + Math.cos(turn) * 1.18, y: middle.y + 0.95 + Math.sin(turn * 0.7) * 0.5, z: middle.z + Math.sin(turn) * 1.18 }, near);
};

/** A white-hot point with a soft halo. It always faces the camera. */
const createEmber = (size: number) => {
  const ember = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: { uSize: { value: size }, uStrength: { value: 1 }, uDay: { value: 0 } },
    vertexShader: /* glsl */ `
      uniform float uSize;
      varying vec2 vPlace;
      void main() {
        vPlace = position.xy * 2.0;
        vec4 middle = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        // A little closer to the eye, so that steps beside it do not cut the halo.
        middle.xyz *= 0.95;
        middle.xy += position.xy * uSize;
        gl_Position = projectionMatrix * middle;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uStrength, uDay;
      varying vec2 vPlace;
      void main() {
        float far = length(vPlace);
        // Bright and small in the middle, and out into the dark without an edge.
        float glow = 1.0 / (1.0 + far * far * 3600.0);
        float fade = 1.0 - smoothstep(0.35, 1.0, far);
        vec3 color = mix(vec3(1.0, 0.46, 0.18), vec3(1.0, 0.86, 0.66), smoothstep(0.02, 0.7, glow)) * glow * 16.0 * fade;
        // On a bright sky added light would hardly show, so there the halo covers what is behind it.
        float cover = min(1.0, glow * 9.0) * fade * uDay;
        gl_FragColor = vec4(color, cover) * uStrength;
      }`,
    transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  }));
  ember.frustumCulled = false;
  return ember;
};

/** A small light that leads the way up the stairs. It draws a fading line behind it when it moves. On its way it lights the engine of the rocket. */
export const createLight = (engine: Place) => {
  const placeOf = (step: number, time: number) => between(wayOf(step, time), engine, touchAt(step));
  const group = new THREE.Group();
  const ember = createEmber(1.7);
  const lamp = new THREE.PointLight('#ffae70', 2.6, 5.5, 1.6);
  const head = new THREE.Group();
  head.add(ember, lamp);

  const places = new Float32Array(TRAIL * 3);
  const parts = Float32Array.from({ length: TRAIL }, (_, i) => i / (TRAIL - 1));
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.BufferAttribute(places, 3).setUsage(THREE.DynamicDrawUsage));
  shape.setAttribute('aPart', new THREE.BufferAttribute(parts, 1));
  const trail = new THREE.Points(shape, new THREE.ShaderMaterial({
    uniforms: { uAmount: { value: 0 }, uHeight: { value: 900 } },
    vertexShader: /* glsl */ `
      attribute float aPart;
      uniform float uHeight;
      varying float vPart;
      void main() {
        vPart = aPart;
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = max(1.5, uHeight * 0.11 * (1.0 - aPart * 0.5) / -view.z);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uAmount;
      varying float vPart;
      void main() {
        float edge = 1.0 - smoothstep(0.0, 0.5, length(gl_PointCoord - 0.5));
        gl_FragColor = vec4(vec3(1.0, 0.55, 0.26) * edge * pow(max(1.0 - vPart, 0.0), 1.8) * uAmount, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  trail.frustumCulled = false;
  trail.layers.set(NOT_MIRRORED);
  group.add(head, trail);
  let stretch = 0;

  return {
    group,
    resize: (height: number) => {
      trail.material.uniforms.uHeight.value = height;
    },
    update: ({ step, speed, time, delta, still, day, flash }: Moment) => {
      const { x, y, z } = placeOf(step, time);
      const float = Math.sin(time * 1.1) * 0.035 * (1 - touchAt(step));
      head.position.set(x, y + float, z);
      stretch = still ? 0 : approach(stretch, clamp(speed / 9, -1, 1), 4, delta);
      const long = stretch * 7;
      for (let i = 0; i < TRAIL; i++) {
        const place = placeOf(clamp(step - parts[i] * long, -1, STEP_COUNT - 1), time - parts[i] * 0.5);
        places.set([place.x, place.y + float * (1 - parts[i]), place.z], i * 3);
      }
      shape.attributes.position.needsUpdate = true;
      trail.material.uniforms.uAmount.value = Math.min(1, Math.abs(stretch) * 3) * 0.36;
      // At the top it goes through the door, and out there the sun rises.
      const left = 1 - smooth((step - (STEP_COUNT - 1.7)) / 0.6);
      ember.visible = left > 0.01; // The lamp stays: with one lamp less, all shaders would be built again.
      ember.material.uniforms.uStrength.value = (1 + Math.sin(time * 1.9) * 0.12 + flash * 3) * left;
      ember.material.uniforms.uDay.value = day;
      lamp.intensity = 2.6 * left;
    },
  };
};
