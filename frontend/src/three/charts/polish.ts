import * as THREE from 'three';
import type { Tones } from './tones';

/**
 * The material of all charts. The lamp hangs up on the left, and the colours are mixed by hand, so that each value ends
 * in exactly the colour that the legend shows.
 *
 * The attribute "glow" holds three numbers for each corner: the way from the base (0) to the value (1), how weak the
 * light of a crest is by then (0 at the crest itself), and the way to that crest in pixels, for the bright line on it.
 */

const vertexShader = /* glsl */ `
  attribute vec3 glow;
  varying vec3 vGlow;
  varying vec3 vPlace;
  varying vec3 vFace;
  void main() {
    vGlow = glow;
    vPlace = position;
    vFace = normal;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const fragmentShader = /* glsl */ `
  uniform vec3 uDeep, uBody, uLit, uShine;
  uniform float uLight, uFade, uSpokes;
  varying vec3 vGlow;
  varying vec3 vPlace;
  varying vec3 vFace;
  const vec3 LAMP = vec3(-0.32, 0.79, 0.52);
  void main() {
    float along = vGlow.x;
    float engraved = 0.0;
    #ifdef ROUND
      // A score chart: bright on the outside, with its scale engraved, a line for each quarter and each spoke.
      float way = length(vPlace.xy);
      float part = 6.2831853 / uSpokes;
      float turn = abs(mod(atan(vPlace.x, vPlace.y + 0.000001) + part * 0.5, part) - part * 0.5);
      float quarters = way * cos(part * 0.5 - turn) / cos(part * 0.5) * 4.0;
      float aside = way * sin(turn);
      float nearest = min(abs(fract(quarters + 0.5) - 0.5) / max(fwidth(quarters), 0.00001), aside / max(fwidth(aside), 0.00001));
      along = 0.52 + 0.48 * way;
      engraved = 0.34 * (1.0 - smoothstep(0.3, 1.2, nearest)) * smoothstep(0.02, 0.2, way) * step(0.9, vFace.z);
    #endif
    vec3 color = mix(uDeep, uBody, smoothstep(0.0, 0.6, along));
    color = mix(color, uLit, max(smoothstep(0.42, 1.0, along), exp(-vGlow.y)));
    float lamp = dot(vFace, LAMP) - LAMP.z; // Zero for the front.
    color = lamp > 0.0 ? mix(color, uShine, min(1.0, lamp * 1.7)) : mix(color, uDeep * 0.45, min(1.0, -lamp * 0.62));
    color = mix(color, uShine, 0.8 * (1.0 - smoothstep(0.9, 2.1, vGlow.z)));
    color = mix(color, uDeep, engraved);
    color *= exp(min(0.0, vPlace.z) * uFade); // The light gets weaker towards the back.
    gl_FragColor = vec4(min(vec3(1.0), color * uLight), 1.0);
  }`;

export type Polish = THREE.ShaderMaterial & { uniforms: { uLight: { value: number } } };

/** With "spokes" it is the plate of a radar chart with this number of corners. */
export const polish = ({ deep, body, lit, shine }: Tones, { spokes = 0, fade = 0 } = {}) => {
  const plain = (color: string) => ({ value: new THREE.Color().setStyle(color, THREE.LinearSRGBColorSpace) });
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uDeep: plain(deep), uBody: plain(body), uLit: plain(lit), uShine: plain(shine),
      uLight: { value: 1 }, uFade: { value: fade }, uSpokes: { value: spokes },
    },
    defines: spokes ? { ROUND: '' } : {},
  }) as Polish;
};

/** Far enough from any crest to stay without its light. */
export const FAR = 999;

export const setGlow = (geometry: THREE.BufferGeometry, glow: (x: number, y: number) => number) => {
  const { position } = geometry.attributes;
  const values = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) values.set([glow(position.getX(i), position.getY(i)), FAR, FAR], i * 3);
  geometry.setAttribute('glow', new THREE.BufferAttribute(values, 3));
};
