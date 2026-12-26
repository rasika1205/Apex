import * as THREE from 'three';
import { random } from '../kit';
import { INNER, OUTER, RISE, STEP_WIDTH, landingAngle } from './spiral';
import { NOT_MIRRORED } from './surroundings';
import type { Hour } from './surroundings';

/** All of it happens inside a drum of air around the stand. Its middle is the floor of the landing, x points outwards and z up the stairs. */
const WIDE = 1.95;
const LOW = -0.75;
const HIGH = 1.35;
/** The upper side of the stand, above the floor. */
export const STAND_TOP = 0.185;
const STAND_RADIUS = 0.66;

const number = (value: number) => value.toFixed(4);

/** Round billows in a small block of air that repeats in all directions. */
const createPuffs = () => {
  const SIZE = 32;
  const layers = [4, 8].map((cells, layer) => {
    const points = Float32Array.from({ length: cells ** 3 * 3 }, (_, i) => random(i + layer * 5000 + 900));
    return (x: number, y: number, z: number) => {
      const [u, v, w] = [x, y, z].map((value) => (value / SIZE) * cells);
      let nearest = 9;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
        const [a, b, c] = [Math.floor(u) + i, Math.floor(v) + j, Math.floor(w) + k];
        const at = (((a + cells) % cells) + ((b + cells) % cells) * cells + ((c + cells) % cells) * cells * cells) * 3;
        nearest = Math.min(nearest, (a + points[at] - u) ** 2 + (b + points[at + 1] - v) ** 2 + (c + points[at + 2] - w) ** 2);
      }
      return Math.max(0, 1 - Math.sqrt(nearest));
    };
  });
  const data = new Uint8Array(SIZE ** 3);
  for (let i = 0; i < data.length; i++) {
    const [x, y, z] = [i % SIZE, Math.floor(i / SIZE) % SIZE, Math.floor(i / SIZE ** 2)];
    data[i] = Math.min(255, (layers[0](x, y, z) * 0.68 + layers[1](x, y, z) * 0.32) * 330);
  }
  const texture = new THREE.Data3DTexture(data, SIZE, SIZE, SIZE);
  texture.format = THREE.RedFormat;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping;
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  return texture;
};

/**
 * The flame of the rocket and the smoke that it drives over the landing. The flame is thin, so the place where a ray
 * passes its axis tells everything about it. The smoke needs steps through the air.
 */
export const createExhaust = (hour: Hour, grain: THREE.Texture, place: { x: number; y: number; z: number }, landing: number) => {
  const angle = Math.atan2(place.z, place.x);
  const middle = landingAngle(landing);
  const off = Math.atan2(Math.sin(angle - middle), Math.cos(angle - middle)); // The object does not stand exactly in the middle.
  const half = (17 * Math.PI) / 180;
  const uniforms = {
    uGrain: { value: grain }, uPuffs: { value: createPuffs() }, uTime: { value: 0 }, uFlame: { value: 0 }, uSmoke: { value: 0 }, uDay: { value: 0 },
    /** Another start for the steps in each picture, so that the eye sees smooth smoke and no pattern. */
    uShift: { value: 0 },
    /** The mouth of the engine and the way of the flame, in the space of this drum. */
    uMouth: { value: new THREE.Vector3(0, 0.6, 0) }, uDown: { value: new THREE.Vector3(0, -1, 0) },
    uAir: { value: hour.fill }, uHorizon: { value: hour.horizon }, uSun: { value: hour.key },
  };
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(WIDE, WIDE, HIGH - LOW, 40, 1).translate(0, (HIGH + LOW) / 2, 0),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: /* glsl */ `
        varying vec3 vPlace, vEye;
        void main() {
          vPlace = position;
          vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uGrain;
        uniform highp sampler3D uPuffs;
        uniform vec3 uMouth, uDown, uAir, uHorizon, uSun;
        uniform float uTime, uFlame, uSmoke, uDay, uShift;
        varying vec3 vPlace, vEye;

        /** The landing with its steps, and how close the place is to an edge of the stairs, from 0 to 1. */
        vec2 floorAt(vec3 place) {
          vec2 flat2 = vec2(place.x + ${number(Math.hypot(place.x, place.z))}, place.z);
          float turn = atan(flat2.y, flat2.x) + ${number(off)};
          float steps = turn > ${number(half)} ? ceil((turn - ${number(half)}) / ${number(STEP_WIDTH)}) : turn < ${number(-half)} ? -ceil((${number(-half)} - turn) / ${number(STEP_WIDTH)}) : 0.0;
          float edge = ${number(OUTER)} + 0.92 * smoothstep(0.52, 0.14, abs(turn));
          float r = length(flat2);
          return vec2(steps * ${number(RISE)}, max(smoothstep(edge - 0.12, edge + 0.34, r), smoothstep(${number(INNER + 0.35)}, ${number(INNER)}, r)));
        }

        float puffs(vec3 place) { return textureLod(uPuffs, place, 0.0).r; }

        /** Smoke that rolls outwards, low over the floor. Below 0 is something solid. "bright" is darker between the billows. */
        float smokeAt(vec3 place, out float bright) {
          bright = 1.0;
          float far = length(place.xz);
          vec2 ground = floorAt(place);
          float high = place.y - ground.x;
          if (high < 0.0) return -1.0;
          high = place.y - min(ground.x, 0.0); // It flows down the stairs, but does not climb them.
          float rim = 0.75 + 1.2 * uSmoke;
          if (far < 0.42 || far > rim) return 0.0;
          // Two copies of the billows move outwards and take turns, so that nothing gets stretched.
          vec3 out3 = vec3(place.x / far, -0.12, place.z / far) * 0.42;
          vec3 at = place * vec3(0.42, 0.62, 0.42) + vec3(0.0, uTime * 0.035, 0.0);
          float one = fract(uTime * 0.62), two = fract(uTime * 0.62 + 0.5);
          float large = mix(puffs(at + 0.37 - out3 * (two - 0.5)), puffs(at - out3 * (one - 0.5)), 1.0 - abs(one * 2.0 - 1.0));
          float small = puffs(place * vec3(1.3, 1.6, 1.3) - out3 * 3.0 * fract(uTime * 0.31) + vec3(0.0, uTime * 0.11, 0.0));
          float shape = smoothstep(0.12, 0.95, large * 0.72 + small * 0.28);
          float top = 0.1 + 0.44 * smoothstep(0.5, 1.45, far);
          float thick = shape - 0.22 - 0.62 * high / top - 0.75 * smoothstep(rim - 0.6, rim, far) - 0.5 * smoothstep(0.75, 0.45, far) - 0.9 * ground.y;
          bright = 0.3 + 0.85 * shape * shape + 0.45 * high / top;
          return smoothstep(0.0, 0.3, thick);
        }

        void main() {
          vec3 way = normalize(vPlace - vEye);

          /* Where the ray enters and leaves the drum of air. It ends at the stand, at the floor or at the rocket. */
          float a = max(dot(way.xz, way.xz), 0.00001);
          float b = dot(vEye.xz, way.xz);
          float c = dot(vEye.xz, vEye.xz);
          float root = sqrt(max(b * b - a * (c - ${number(WIDE * WIDE)}), 0.0));
          float near = max((-b - root) / a, 0.0), far = (-b + root) / a;
          // Smoke stays low, so the steps do not need to begin above it.
          float low = (${number(LOW)} - vEye.y) / way.y, high = (0.62 - vEye.y) / way.y;
          near = max(near, min(low, high));
          far = min(far, max(low, high));
          float inner = b * b - a * (c - ${number(STAND_RADIUS ** 2)});
          if (inner > 0.0) {
            float side = (-b - sqrt(inner)) / a;
            if (side > 0.0 && vEye.y + way.y * side < ${number(STAND_TOP)}) far = min(far, side);
          }
          float lid = (${number(STAND_TOP)} - vEye.y) / way.y;
          if (lid > 0.0 && length(vEye.xz + way.xz * lid) < ${number(STAND_RADIUS)}) far = min(far, lid);
          vec3 size = vec3(0.285, 0.76, 0.285);
          vec3 o = (vEye - uMouth - vec3(0.0, 0.79, 0.0)) / size, d = way / size;
          float body = dot(o, d) * dot(o, d) - dot(d, d) * (dot(o, o) - 1.0);
          if (body > 0.0) far = min(far, (-dot(o, d) - sqrt(body)) / dot(d, d));

          /* The flame: a white-hot core with knots where its shock waves cross, an orange skin that flutters, and a wide foot. */
          vec3 fire = vec3(0.0);
          float cover = 0.0;
          float gap = max((${number(STAND_TOP)} - uMouth.y) / uDown.y, 0.03);
          vec3 from = vEye - uMouth;
          float along = dot(way, uDown);
          float down = (dot(uDown, from) - along * dot(way, from)) / max(1.0 - along * along, 0.02);
          float stay = clamp(down, 0.0, gap);
          float flameAt = dot(uMouth + uDown * stay - vEye, way);
          if (uFlame > 0.001) {
            vec3 aside = vEye + way * flameAt - uMouth - uDown * stay;
            vec3 beside = cross(uDown, way);
            float side = dot(aside, beside) / max(length(beside), 0.0001);
            float past = dot(aside, aside) - side * side;
            float part = stay / gap;
            float quick = textureLod(uGrain, vec2(side * 2.1 + 0.2, stay * 0.5 - uTime * 2.3), 0.0).g;
            float slow = textureLod(uGrain, vec2(side * 0.7 + 0.6, stay * 0.3 - uTime * 1.1), 0.0).r;
            float flutter = ((quick - 0.5) * 0.12 + (slow - 0.5) * 0.09) * smoothstep(0.0, 0.5, stay);
            float d2 = (side + flutter) * (side + flutter) + past;
            float middle2 = (side + flutter * 0.3) * (side + flutter * 0.3) + past; // The core holds its line.
            float reach = uFlame * 1.3;
            float ends = smoothstep(0.004, 0.03, down) * smoothstep(reach + 0.02, reach * 0.5, part);
            float foot = pow(smoothstep(0.55, 1.0, part), 2.0) * min(1.0, uFlame * 1.2);
            float wave = cos(stay * 41.0 - 0.5) * exp(-stay * 2.1);
            float core = 0.047 * (1.0 - 0.3 * part) * (1.0 + 0.24 * wave) + 0.05 * foot;
            float skin = mix(0.078, 0.112, smoothstep(0.0, 0.22, stay)) * (1.0 - 0.22 * part) + 0.17 * foot;
            fire += vec3(6.6, 4.9, 3.1) * exp(-middle2 / (core * core)) * (1.0 + 0.75 * wave) * (1.0 - 0.3 * part);
            fire += vec3(4.6, 1.35, 0.2) * exp(-d2 / (skin * skin)) * (0.35 + 1.15 * quick) * (1.0 - 0.35 * foot);
            fire += vec3(0.62, 0.17, 0.03) * exp(-d2 / 0.06) * (0.5 + slow) * smoothstep(0.0, 0.2, down);
            fire += vec3(0.25, 0.62, 2.3) * exp(-d2 / 0.0085) * exp(-stay * 13.0);
            fire *= ends;
            cover = 0.9 * exp(-d2 / (skin * skin * 0.75)) * ends;
            // On the stand it runs outwards in thin tongues.
            float landed = smoothstep(0.45, 1.0, uFlame);
            float hit = (${number(STAND_TOP + 0.014)} - vEye.y) / way.y;
            vec2 spot = vEye.xz + way.xz * hit - uMouth.xz - uDown.xz * gap;
            float r = length(spot);
            if (hit > 0.0 && r < 0.75) {
              float turn = atan(spot.y, spot.x) / 6.2831853;
              float tongues = textureLod(uGrain, vec2(turn * 5.0, r * 0.35 - uTime * 0.9), 0.0).g * 0.6 + textureLod(uGrain, vec2(turn * 9.0 + 0.4, r * 0.6 - uTime * 1.6), 0.0).g * 0.4;
              float length2 = 0.2 + 0.36 * smoothstep(0.36, 0.7, tongues);
              fire += (vec3(5.4, 3.3, 1.6) * exp(-r * r / 0.013) + vec3(3.6, 1.05, 0.15) * smoothstep(length2, length2 * 0.25, r) * (0.25 + 1.1 * tongues)) * landed;
              cover = max(cover, 0.75 * smoothstep(length2, length2 * 0.3, r) * landed);
            }
          }

          /* The smoke, from the front to the back, lit by the sky and from inside by the flame. */
          vec3 color = vec3(0.0);
          float clear = 1.0;
          bool burned = false;
          vec3 heart = uMouth + uDown * gap * 0.7;
          vec3 air = mix(uAir * 1.5 + uHorizon * 0.2, uAir * 0.42 + uHorizon * 0.34, uDay);
          if (uSmoke > 0.001 && far > near) {
            float piece = (far - near) / 22.0;
            float start = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))) + uShift);
            for (int i = 0; i < 22; i++) {
              float at = near + (float(i) + start) * piece;
              if (!burned && at > flameAt) {
                color += fire * clear;
                clear *= 1.0 - cover;
                burned = true;
              }
              vec3 here = vEye + way * at;
              float bright;
              float thick = smokeAt(here, bright);
              if (thick < 0.0) break;
              if (thick < 0.002) continue;
              vec3 gone = heart - here;
              vec3 light = (air + uSun * 0.09) * bright + vec3(1.0, 0.4, 0.12) * uFlame * bright * 1.1 / (0.12 + dot(gone, gone) * 1.5);
              float gate = 1.0 - exp(-thick * min(1.0, uSmoke * 1.4) * piece * 4.6);
              color += light * gate * clear;
              clear *= 1.0 - gate;
              if (clear < 0.02) break;
            }
          }
          if (!burned) {
            color += fire * clear;
            clear *= 1.0 - cover;
          }
          gl_FragColor = vec4(color, 1.0 - clear);
        }`,
      transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    })
  );
  mesh.position.set(place.x, place.y, place.z);
  mesh.rotation.y = -angle;
  mesh.updateMatrixWorld(true);
  mesh.layers.set(NOT_MIRRORED);
  mesh.renderOrder = 4;
  return { mesh, uniforms };
};

/** The soft shadow of the rocket on its stand: one spot under the engine and one at each fin. */
export const createShadow = (place: { x: number; y: number; z: number }, size: number) => {
  const uniforms = { uTurn: { value: new THREE.Vector2(1, 0) }, uAmount: { value: 1 } };
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(STAND_RADIUS - 0.02, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vPlace;
      void main() {
        vPlace = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec2 uTurn;
      uniform float uAmount;
      varying vec2 vPlace;
      void main() {
        vec2 place = abs(vec2(dot(vPlace, uTurn), dot(vPlace, vec2(-uTurn.y, uTurn.x))));
        vec2 fin = place - ${number(0.665 * Math.SQRT1_2 * size)};
        float dark = 0.7 * exp(-dot(place, place) / 0.05) + 0.42 * exp(-dot(fin, fin) / 0.0016) + 0.4 * exp(-dot(fin, fin) / 0.014);
        gl_FragColor = vec4(0.012, 0.016, 0.024, min(dark, 0.9) * uAmount);
      }`,
    transparent: true, depthWrite: false,
  }));
  mesh.position.set(place.x, place.y + STAND_TOP + 0.002, place.z);
  mesh.layers.set(NOT_MIRRORED);
  return { mesh, uniforms };
};

const SPARKS = 54;
/** How long the sparks fly, in seconds. */
export const SPARK_TIME = 1.1;

/** The sparks that jump when the light touches the engine: thin lines along their way. */
export const createSparks = (floor: number) => {
  const seeds = Float32Array.from({ length: SPARKS * 12 }, (_, i) => random(Math.floor(i / 12) * 3 + (i % 3) + 4100));
  const corners = Float32Array.from({ length: SPARKS * 8 }, (_, i) => [0, -1, 0, 1, 1, -1, 1, 1][i % 8]);
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
  shape.setAttribute('aCorner', new THREE.BufferAttribute(corners, 2));
  shape.setIndex(Array.from({ length: SPARKS }, (_, i) => [0, 2, 1, 1, 2, 3].map((corner) => corner + i * 4)).flat());
  const uniforms = { uFrom: { value: new THREE.Vector3() }, uFloor: { value: floor }, uSince: { value: 9 } };
  const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      attribute vec2 aCorner;
      uniform vec3 uFrom;
      uniform float uFloor, uSince;
      varying float vHeat;
      varying vec2 vPlace;
      vec4 sparkAt(float time) {
        float turn = position.x * 6.2831853;
        float speed = 1.1 + position.y * position.y * 3.6;
        float slowed = (1.0 - exp(-1.9 * time)) / 1.9;
        vec3 place = uFrom + vec3(cos(turn) * speed, 0.3 + position.z * 2.0, sin(turn) * speed) * slowed;
        place.y -= 4.6 * time * time;
        // They bounce on the metal.
        place.y = place.y < uFloor ? uFloor + (uFloor - place.y) * 0.3 : place.y;
        return projectionMatrix * modelViewMatrix * vec4(place, 1.0);
      }
      void main() {
        vec4 head = sparkAt(uSince), tail = sparkAt(max(uSince - 0.045, 0.0));
        float wide = projectionMatrix[1][1] / projectionMatrix[0][0];
        vec2 way = (head.xy / head.w - tail.xy / tail.w) * vec2(wide, 1.0);
        way /= max(length(way), 0.0001);
        gl_Position = mix(tail, head, aCorner.x);
        gl_Position.xy += (vec2(-way.y, way.x) * aCorner.y + way * (aCorner.x * 2.0 - 1.0)) / vec2(wide, 1.0) * (0.0035 + position.y * 0.0025) * gl_Position.w;
        vHeat = max(1.0 - uSince / (0.4 + position.z * ${number(SPARK_TIME - 0.4)}), 0.0);
        vPlace = aCorner;
      }`,
    fragmentShader: /* glsl */ `
      varying float vHeat;
      varying vec2 vPlace;
      void main() {
        float amount = pow(max(1.0 - abs(vPlace.y), 0.0), 1.5) * (0.15 + 0.85 * vPlace.x * vPlace.x) * smoothstep(0.0, 0.35, vHeat);
        gl_FragColor = vec4(mix(vec3(5.0, 1.1, 0.12), vec3(13.0, 8.4, 4.0), vHeat) * amount, amount);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  }));
  mesh.frustumCulled = false;
  mesh.layers.set(NOT_MIRRORED);
  mesh.renderOrder = 5;
  return { mesh, uniforms };
};
