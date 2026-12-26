import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { random } from '../kit';
import type { Staircase } from './ribbon';

/* ---------- The colours of sky and water change on the way up: in dark mode from the night to the first light, in light mode from a clear morning to gold ---------- */

const color = (value: string, amount = 1) => new THREE.Color(value).multiplyScalar(amount);

export const NIGHT = [
  {
    top: color('#0a1119', 0.6), middle: color('#14232f', 0.75), horizon: color('#304654', 0.8), glow: color('#ffb070', 0.12), deep: color('#0a1118', 0.6),
    key: color('#a9c4ec', 1.15), fill: color('#5f7c9e', 0.26), ground: color('#1a1713', 0.5),
  },
  {
    top: color('#1d3a56', 0.8), middle: color('#527189', 0.8), horizon: color('#b3a894', 0.85), glow: color('#ff9c4a', 0.62), deep: color('#152735', 0.7),
    key: color('#dbe1ea', 1.45), fill: color('#8fa8c4', 0.45), ground: color('#43362a', 0.6),
  },
  {
    top: color('#5f8cc0', 0.9), middle: color('#a9c0d6', 0.95), horizon: color('#ffd9a8', 1.2), glow: color('#ff9a4d', 1.5), deep: color('#4c5c70', 0.75),
    key: color('#ffe2bd', 2.7), fill: color('#a9c4e6', 0.95), ground: color('#a07f60', 0.75),
  },
];

export type Hour = (typeof NIGHT)[number];

export const DAY: Hour[] = [
  {
    top: color('#1464c4', 0.95), middle: color('#4c9ee6', 1), horizon: color('#a3d3f6', 1.05), glow: color('#fff2d8', 0.5), deep: color('#075a86', 0.6),
    key: color('#fff1da', 6), fill: color('#8dbcf0', 0.75), ground: color('#5f8aa0', 0.5),
  },
  {
    top: color('#2470c8', 0.95), middle: color('#509fe4', 1), horizon: color('#b4daf4', 1.08), glow: color('#ffe9c0', 0.8), deep: color('#10648c', 0.6),
    key: color('#fff0d6', 6), fill: color('#98c2f0', 0.8), ground: color('#7d9498', 0.55),
  },
  {
    top: color('#2f78cc', 0.95), middle: color('#6aaee8', 1), horizon: color('#ffe6bc', 1.25), glow: color('#ffd89c', 1.3), deep: color('#2f7d98', 0.75),
    key: color('#ffe9c8', 4.8), fill: color('#bcd6f0', 1.2), ground: color('#c0a888', 0.8),
  },
];

export const createHour = (): Hour => Object.fromEntries(Object.keys(NIGHT[0]).map((key) => [key, new THREE.Color()])) as Hour;

/** "dawn" is the way through these colours, from 0 to 1. */
export const setHour = (hour: Hour, dawn: number, hours: Hour[]) => {
  const place = Math.min(0.9999, Math.max(0, dawn)) * (hours.length - 1);
  const from = Math.floor(place);
  (Object.keys(hour) as (keyof Hour)[]).forEach((key) => hour[key].lerpColors(hours[from][key], hours[from + 1][key], place - from));
};

/** The mirror in the water does not see this layer: tiny points would only flicker there. */
export const NOT_MIRRORED = 1;

/** Sky, water and far stairs use the same colours, so they melt into each other. The sky is warmer on its bright side. */
export const SKY = /* glsl */ `
  uniform vec3 uTop, uMiddle, uHorizon, uGlow;
  uniform vec2 uSide;
  uniform float uDay;
  vec3 horizonAt(vec2 way) {
    // Rounding can end just below zero, and the power of a negative number is an invalid colour: a black dot in the picture.
    float side = max(dot(way, uSide) / max(length(way), 0.0001) * 0.5 + 0.5, 0.0);
    return mix(uMiddle * 0.8, uHorizon, 0.3 + 0.7 * pow(side, 9.0)) + uGlow * pow(side, 26.0);
  }
  vec3 skyAt(vec3 way) {
    float height = max(way.y, 0.0);
    vec3 color = mix(horizonAt(way.xz), uMiddle, 1.0 - exp(-height * 11.0));
    return mix(color, uTop, smoothstep(0.04, 0.6, height));
  }
  // The picture keeps few steps of brightness. A little noise hides the lines between them in soft gradients.
  vec4 dithered(vec3 color) {
    float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
    return vec4(color * (1.0 + noise * vec3(0.022, 0.022, 0.04)), 1.0);
  }`;

export const createSkyUniforms = (hour: Hour) => ({
  uTop: { value: hour.top }, uMiddle: { value: hour.middle }, uHorizon: { value: hour.horizon }, uGlow: { value: hour.glow },
  uSide: { value: new THREE.Vector2(0, -1) }, uDay: { value: 0 },
});
export type SkyUniforms = ReturnType<typeof createSkyUniforms>;

/* ---------- Sky ---------- */

export const createSky = (sky: SkyUniforms, grain: THREE.Texture) => {
  const uniforms = { ...sky, uGrain: { value: grain }, uTime: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWay;
      void main() {
        vWay = position;
        vec4 place = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0);
        gl_Position = place.xyww;
      }`,
    fragmentShader: /* glsl */ `
      ${SKY}
      uniform sampler2D uGrain;
      uniform float uTime;
      varying vec3 vWay;
      float puffs(vec2 at) {
        return textureLod(uGrain, at, 0.0).r * 0.56 + textureLod(uGrain, at * 2.1 + 0.3, 0.0).g * 0.28 + textureLod(uGrain, at * 4.7 + 0.1, 0.0).g * 0.16;
      }
      void main() {
        vec3 way = normalize(vWay);
        float height = max(way.y, 0.0);
        vec3 low = horizonAt(way.xz);
        vec3 color = skyAt(way);
        // Long, thin clouds. The picture repeats three times around the sky, without a seam.
        float turn = atan(way.z, way.x + 0.000001) / 6.2831853;
        vec2 place = vec2(turn * 3.0 + uTime * 0.0005, height * 2.6);
        float cloud = textureLod(uGrain, place, 0.0).r * 0.62 + textureLod(uGrain, place * vec2(2.0, 2.6) + 0.3, 0.0).g * 0.38;
        cloud = smoothstep(0.46, 0.76, cloud) * smoothstep(0.0, 0.07, height) * smoothstep(0.62, 0.12, height);
        color = mix(color, mix(uMiddle, low, 0.55) * 1.2, cloud * 0.3 * (1.0 - uDay));
        if (uDay > 0.0) {
          // In light mode white clouds, bright where the sun meets them and bluish below.
          vec2 at = way.xz / (height + 0.16) * 0.09 + uTime * vec2(0.0005, 0.0002);
          float thick = puffs(at);
          float lit = clamp(0.6 + (thick - puffs(at * 0.955)) * 4.2, 0.0, 1.0);
          float shape = smoothstep(0.53, 0.68, thick) * smoothstep(0.05, 0.22, height);
          color = mix(color, mix(mix(uMiddle, uHorizon, 0.45), vec3(1.72, 1.68, 1.6), lit), shape * 0.86 * uDay);
        }
        gl_FragColor = dithered(color);
      }`,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), material);
  dome.frustumCulled = false;
  dome.renderOrder = -2;
  return { dome, uniforms };
};

/** Points of light with their own size and rhythm: stars far away, dust close by. */
const createPoints = (positions: Float32Array, tint: THREE.Color, size: number, drift: number) => {
  const count = positions.length / 3;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(Float32Array.from({ length: count }, (_, i) => random(i + 900)), 1));
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uOpacity: { value: 1 }, uColor: { value: tint } },
    vertexShader: /* glsl */ `
      uniform float uTime, uScale;
      attribute float aSeed;
      varying float vLight;
      void main() {
        vec3 place = position;
        ${drift ? `
        place.y = mod(place.y + uTime * (0.02 + aSeed * 0.06) * ${drift.toFixed(2)}, 18.0);
        place.x += sin(uTime * 0.17 + aSeed * 40.0) * 0.6;
        place.z += cos(uTime * 0.14 + aSeed * 60.0) * 0.6;` : ''}
        float pulse = 0.5 + 0.5 * sin(uTime * (0.3 + aSeed * 0.7) + aSeed * 80.0);
        vLight = (0.4 + 0.6 * pulse * pulse) * (0.25 + 0.75 * pow(fract(aSeed * 17.0), 3.0));
        vec4 view = modelViewMatrix * vec4(place, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = ${size.toFixed(1)} * (0.6 + aSeed * 0.8) * uScale ${drift ? '* (9.0 / -view.z)' : ''};
        ${drift ? 'vLight *= smoothstep(1.5, 4.0, -view.z);' : ''}
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vLight;
      void main() {
        float edge = 1.0 - smoothstep(0.05, 0.5, length(gl_PointCoord - 0.5));
        gl_FragColor = vec4(uColor * edge * vLight * uOpacity, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.layers.set(NOT_MIRRORED);
  return { points, uniforms: material.uniforms };
};

export const createStars = () => {
  const positions = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) {
    const turn = random(i) * Math.PI * 2;
    const height = 0.06 + Math.pow(random(i + 1000), 1.2) * 0.94;
    const flat = Math.sqrt(1 - height * height);
    positions.set([Math.cos(turn) * flat * 180, height * 180, Math.sin(turn) * flat * 180], i * 3);
  }
  return createPoints(positions, color('#dfe8ff', 1.1), 2.2, 0);
};

export const createDust = () => {
  const positions = new Float32Array(260 * 3);
  for (let i = 0; i < 260; i++) {
    const turn = random(i + 300) * Math.PI * 2;
    const radius = 1 + random(i + 600) * 9;
    positions.set([Math.cos(turn) * radius, random(i + 1200) * 18, Math.sin(turn) * radius], i * 3);
  }
  return createPoints(positions, color('#ffd2a0', 0.8), 2.4, 1);
};

/* ---------- Mist over the water ---------- */

export const createMist = (hour: Hour, grain: THREE.Texture) => {
  const places = [
    [15, 9, 13, 3.2], [70, 12, 17, 3.6], [128, 9.5, 13, 2.8], [190, 12, 18, 4], [246, 10, 15, 3.2], [305, 13, 18, 3.8], [30, 24, 30, 6], [140, 26, 34, 6.5], [265, 25, 32, 6],
  ];
  const geometry = new THREE.PlaneGeometry(1, 1);
  const shape = new THREE.InstancedBufferGeometry();
  shape.index = geometry.index;
  shape.setAttribute('position', geometry.attributes.position);
  shape.setAttribute('aPlace', new THREE.InstancedBufferAttribute(new Float32Array(places.flatMap(([turn, radius, width, height]) => [(turn * Math.PI) / 180, radius, width, height])), 4));
  const uniforms = { uTime: { value: 0 }, uMiddle: { value: hour.middle }, uHorizon: { value: hour.horizon }, uGrain: { value: grain }, uAmount: { value: 1 } };
  const mist = new THREE.Mesh(shape, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec4 aPlace;
      uniform float uTime;
      varying vec2 vPlace, vMask;
      void main() {
        vMask = position.xy * 2.0;
        vPlace = vec2(position.x * aPlace.z, position.y * aPlace.w) * 0.055 + aPlace.x * 1.7 + vec2(uTime * 0.0035, 0.0);
        vec4 middle = viewMatrix * vec4(cos(aPlace.x) * aPlace.y, aPlace.w * 0.3, sin(aPlace.x) * aPlace.y, 1.0);
        middle.xy += position.xy * aPlace.zw;
        gl_Position = projectionMatrix * middle;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uMiddle, uHorizon;
      uniform sampler2D uGrain;
      uniform float uAmount, uTime;
      varying vec2 vPlace, vMask;
      void main() {
        float shape = texture2D(uGrain, vPlace).r * 0.65 + texture2D(uGrain, vPlace * 1.9 - vec2(uTime * 0.002, 0.0)).g * 0.35;
        float edge = 1.0 - smoothstep(0.1, 1.0, length(vMask));
        float amount = smoothstep(0.36, 0.78, shape) * edge * edge * 0.34 * uAmount;
        amount += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) * 0.006 * step(0.001, amount);
        gl_FragColor = vec4(mix(uMiddle, uHorizon, 0.75), max(amount, 0.0));
      }`,
    transparent: true, depthWrite: false,
  }));
  mist.frustumCulled = false;
  mist.layers.set(NOT_MIRRORED);
  mist.renderOrder = 3;
  return { mist, uniforms };
};

/* ---------- Still water that mirrors the stairs ---------- */

export const createWater = (hour: Hour, sky: SkyUniforms, grain: THREE.Texture) => {
  const water = new Reflector(new THREE.CircleGeometry(170, 64), {
    textureWidth: 768,
    textureHeight: 512,
    clipBias: 0.002,
    multisample: 0,
    shader: {
      name: 'Water',
      uniforms: {
        color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uGrain: { value: null },
        uTime: { value: 0 }, uDeep: { value: null }, uMirror: { value: 1 },
      },
      vertexShader: /* glsl */ `
        uniform mat4 textureMatrix;
        varying vec4 vMirror;
        varying vec3 vPlace;
        void main() {
          vMirror = textureMatrix * vec4(position, 1.0);
          vec4 place = modelMatrix * vec4(position, 1.0);
          vPlace = place.xyz;
          gl_Position = projectionMatrix * viewMatrix * place;
        }`,
      fragmentShader: /* glsl */ `
        ${SKY}
        uniform sampler2D tDiffuse, uGrain;
        uniform vec3 uDeep;
        uniform float uTime, uMirror;
        varying vec4 vMirror;
        varying vec3 vPlace;
        void main() {
          vec3 toEye = cameraPosition - vPlace;
          float distance = length(toEye);
          vec2 place = vPlace.xz * 0.075;
          vec2 wave = texture2D(uGrain, place + uTime * vec2(0.0042, 0.003)).rg + texture2D(uGrain, place * 2.3 - uTime * vec2(0.006, 0.0036)).gr * 0.5 - 0.75;
          vec2 at = vMirror.xy / vMirror.w + wave * vec2(0.03, 0.055) * smoothstep(90.0, 5.0, distance);
          // Lights on moving water draw long, soft lines towards the viewer.
          float start = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
          vec3 image = vec3(0.0);
          for (int i = 0; i < 6; i++) {
            float off = (float(i) - 2.5 + start) / 3.0;
            image += textureLod(tDiffuse, at + vec2(off * 0.0025, off * 0.036), 1.2 + abs(off) * 1.6).rgb;
          }
          image /= 6.0;
          float facing = clamp(toEye.y / distance + wave.x * 0.05, 0.0, 1.0);
          float fresnel = 0.09 + 0.91 * pow(1.0 - facing, 4.6);
          vec3 low = horizonAt(-toEye.xz);
          vec3 color = mix(uDeep, mix(low * 0.55, image, uMirror), fresnel * 0.96);
          if (uDay > 0.0) {
            // Sunlight: every small wave that leans the right way flashes.
            // Each layer is turned another way, so that the pattern never lines up.
            vec2 fine = texture2D(uGrain, mat2(0.8, 0.6, -0.6, 0.8) * place * 6.3 + uTime * vec2(0.021, 0.013)).rg
              + texture2D(uGrain, mat2(0.28, -0.96, 0.96, 0.28) * place * 15.7 - uTime * vec2(0.017, 0.031)).gr - 1.0;
            vec3 lean = normalize(vec3(wave.x * 0.32 + fine.x * 0.5, 1.0, wave.y * 0.32 + fine.y * 0.5));
            vec3 sun = normalize(vec3(uSide.x, 0.46, uSide.y));
            float flash = max(dot(reflect(-toEye / distance, lean), sun), 0.0);
            // Close by, single waves are large on the screen, and full flashes would be hard white patches.
            float glitter = smoothstep(120.0, 20.0, distance) * (0.05 + 0.95 * smoothstep(8.0, 38.0, distance));
            color += vec3(1.0, 0.95, 0.84) * (pow(flash, 260.0) * 9.0 + pow(flash, 24.0) * 0.4) * glitter * uDay;
            color *= 1.0 + (wave.x + wave.y + fine.x * 0.6) * 0.34 * uDay;
          }
          // Mist over the water: bluish close by, and the colour of the horizon where the two meet.
          color = mix(color, mix(uMiddle, low, smoothstep(10.0, 110.0, distance)), max((1.0 - exp(-distance * 0.0075)) * (1.0 - uDay * 0.45), smoothstep(80.0, 160.0, distance)));
          gl_FragColor = dithered(color);
        }`,
    },
  });
  const { texture } = water.getRenderTarget();
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  const { uniforms } = water.material as THREE.ShaderMaterial;
  uniforms.uDeep.value = hour.deep;
  Object.assign(uniforms, sky);
  uniforms.uGrain.value = grain;
  water.rotation.x = -Math.PI / 2;
  water.frustumCulled = false;
  return { water, uniforms };
};

/* ---------- Other people's stairs, far out on the water ---------- */

export const createDistance = (staircase: Staircase) => {
  const group = new THREE.Group();
  // These places never lie behind the text of the landing page, from none of its camera positions.
  const spots: [angle: number, radius: number, scale: number][] = [
    [23, 95, 1.4], [45, 55, 1], [78, 95, 1.5], [123, 87, 0.8], [179, 93, 1.7], [279, 88, 1.3], [296, 46, 1.6], [333, 70, 0.95],
  ];
  spots.forEach(([angle, radius, scale], i) => {
    const turn = (angle * Math.PI) / 180;
    const far = staircase.copy(scale);
    far.position.set(Math.cos(turn) * radius, -0.3, Math.sin(turn) * radius);
    far.rotation.y = i * 1.9;
    group.add(far);
  });
  return group;
};
