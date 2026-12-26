import * as THREE from 'three';
import { smooth } from '../kit';
import { createSilver } from './silver';
import { SKY } from './surroundings';
import type { SkyUniforms } from './surroundings';
import {
  INNER, OUTER, RISE, STEP_COUNT, STEP_WIDTH, around, edgeRadius, isLanding, rampHeight, stepAngle, stepHeight, stepStart,
} from './spiral';

/**
 * The staircase: one sculpted ribbon of brushed silver. A smooth underside, a wall on the inner side with a bronze handrail,
 * and steps with a line of light hidden under each front edge.
 */

const WALL = 0.075;
const WALL_HEIGHT = 0.82;
const DEEP = 0.38; // Thickness of the ribbon at the wall …
const THIN = 0.2; // … and at its outer edge.
const ROUND = 0.07;
const EDGE = 0.011;
const NOSE = 0.045;
const SETBACK = 0.0135; // The front of a step stands back under its edge, in radians.
const LIGHT_RANGE = 2.5;

/** What a piece of the surface is; the shader lights each kind in its own way. */
const PLAIN = 0;
const TREAD = 1;
const RISER = 2;
const LAMP = 3;
const SIDE = 4;

type Triple = [number, number, number];

interface Corner {
  place: Triple;
  normal: Triple;
  /** Along the brushed lines and across them, in metres. */
  uv: [number, number];
  /** Which way the lines run. */
  line: Triple;
  /** Two distances that the light needs. */
  away?: [number, number];
  light?: number;
}

/** The angles at which the ribbon is cut, step by step. Neighbouring surfaces share them, so there are no gaps. */
const cuts = (fine: number) =>
  Array.from({ length: STEP_COUNT }, (_, step) => {
    const from = stepStart(step) + SETBACK;
    const to = step === STEP_COUNT - 1 ? stepAngle(step) + (stepAngle(step) - stepStart(step)) : stepStart(step + 1) + SETBACK;
    const pieces = Math.max(1, Math.round((isLanding(step) ? 16 : 4) * fine));
    return Array.from({ length: pieces + 1 }, (_, i) => from + ((to - from) * i) / pieces);
  });

const wallHeight = (angle: number) => 0.03 + (WALL_HEIGHT - 0.03) * smooth((angle - stepStart(0)) / (STEP_WIDTH * 5));

const createShape = (fine: number) => {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const tangent: number[] = [];
  const info: number[] = [];
  const index: number[] = [];
  const [a, b, c, n] = Array.from({ length: 4 }, () => new THREE.Vector3());

  const patch = (kind: number, columns: number, rows: number, at: (column: number, row: number) => Corner) => {
    const start = position.length / 3;
    for (let column = 0; column <= columns; column++) {
      for (let row = 0; row <= rows; row++) {
        const corner = at(column, row);
        position.push(...corner.place);
        normal.push(...corner.normal);
        uv.push(...corner.uv);
        tangent.push(...corner.line, 1);
        info.push(kind, corner.light ?? 0, ...(corner.away ?? [0, 0]));
      }
    }
    // The normals tell which way round the triangles have to run.
    const middle = start + Math.floor(columns / 2) * (rows + 1);
    a.fromArray(position, middle * 3);
    b.fromArray(position, (middle + rows + 1) * 3).sub(a);
    c.fromArray(position, (middle + 1) * 3).sub(a);
    const turned = b.cross(c).dot(n.fromArray(normal, middle * 3)) < 0;
    for (let column = 0; column < columns; column++) {
      for (let row = 0; row < rows; row++) {
        const p = start + column * (rows + 1) + row;
        const q = p + rows + 1;
        if (turned) index.push(p, p + 1, q, q, p + 1, q + 1);
        else index.push(p, q, p + 1, p + 1, q, q + 1);
      }
    }
  };

  const at = (angle: number, radius: number, y: number): Triple => [Math.cos(angle) * radius, y, Math.sin(angle) * radius];
  const outwards = (angle: number, amount = 1): Triple => [Math.cos(angle) * amount, 0, Math.sin(angle) * amount];
  const backwards = (angle: number): Triple => [Math.sin(angle), 0, -Math.cos(angle)]; // Down the stairs.
  const forwards = (angle: number, y = 0): Triple => [-Math.sin(angle), y, Math.cos(angle)];
  const upwards = (angle: number, radius: number) => forwards(angle, (rampHeight(angle + 0.02) - rampHeight(angle - 0.02)) / (0.04 * radius));

  const steps = cuts(fine);
  const line = steps.flatMap((step, i) => (i ? step.slice(1) : step));
  const numbers = steps.flatMap((step, i) => (i ? step.slice(1) : step).map((angle) => i + (angle - step[0]) / (step[step.length - 1] - step[0]) - 0.5));

  /* The underside, from the wall out to the rounded edge. */
  const inside = INNER - WALL;
  const under = (angle: number, row: number): [number, number] => {
    const edge = edgeRadius(angle);
    const height = rampHeight(angle);
    if (row <= 6) {
      const part = row / 6;
      return [inside + (edge - ROUND - inside) * part, height - DEEP + (DEEP - THIN) * part];
    }
    const turn = ((row - 6) / 4) * (Math.PI / 2);
    return [edge - ROUND + Math.sin(turn) * ROUND, height - THIN + ROUND - Math.cos(turn) * ROUND];
  };
  const underPlace = (angle: number, row: number) => at(angle, ...under(angle, row));
  patch(PLAIN, line.length - 1, 10, (column, row) => {
    const angle = line[column];
    const place = underPlace(angle, row);
    a.set(...underPlace(angle + 0.01, row)).sub(b.set(...underPlace(angle - 0.01, row))).normalize();
    b.set(...underPlace(angle, Math.min(10, row + 0.5))).sub(c.set(...underPlace(angle, Math.max(0, row - 0.5))));
    n.crossVectors(b, a).normalize();
    if (n.y > 0.2) n.negate();
    return { place, normal: [n.x, n.y, n.z], uv: [angle * OUTER, under(angle, row)[0]], line: [a.x, a.y, a.z], light: numbers[column] };
  });

  /* The wall: its side to the steps catches the light under the handrail. */
  const top = (angle: number) => rampHeight(angle) + wallHeight(angle);
  patch(SIDE, line.length - 1, 1, (column, row) => {
    const angle = line[column];
    const y = row ? top(angle) - 0.02 : rampHeight(angle) - 0.25;
    return { place: at(angle, INNER, y), normal: outwards(angle), uv: [angle * INNER, y - rampHeight(angle)], line: upwards(angle, INNER), light: numbers[column], away: [top(angle) - y, y - rampHeight(angle)] };
  });
  patch(PLAIN, line.length - 1, 4, (column, row) => {
    const angle = line[column];
    const y = top(angle);
    const [radius, height, normalAt] = ([
      [INNER, y - 0.02, outwards(angle)], [INNER - 0.02, y, [0, 1, 0]], [inside + 0.02, y, [0, 1, 0]],
      [inside, y - 0.02, outwards(angle, -1)], [inside, rampHeight(angle) - DEEP, outwards(angle, -1)],
    ] as [number, number, Triple][])[row];
    return { place: at(angle, radius, height), normal: normalAt, uv: [angle * INNER, height - rampHeight(angle) + (INNER - radius)], line: upwards(angle, INNER), light: numbers[column] };
  });

  steps.forEach((cut, step) => {
    const y = stepHeight(step);
    const below = step ? y - RISE : -0.4;
    const nose = stepStart(step);
    const last = cut[cut.length - 1];
    const tread = [nose, ...cut];

    // The outer side, with the small overhang of the front edge.
    patch(PLAIN, cut.length - 1, 1, (column, row) => {
      const angle = cut[column];
      const height = row ? y - EDGE : rampHeight(angle) - THIN + ROUND;
      return { place: at(angle, edgeRadius(angle), height), normal: outwards(angle), uv: [angle * OUTER, height - rampHeight(angle)], line: forwards(angle), light: step };
    });
    patch(PLAIN, 1, 1, (column, row) => {
      const angle = column ? cut[0] : nose;
      const height = row ? y - EDGE : y - NOSE;
      return { place: at(angle, edgeRadius(angle), height), normal: outwards(angle), uv: [angle * OUTER, height - rampHeight(angle)], line: forwards(angle), light: step };
    });
    patch(PLAIN, tread.length - 1, 1, (column, row) => {
      const angle = tread[column];
      const edge = edgeRadius(angle);
      return { place: at(angle, row ? edge - EDGE : edge, row ? y : y - EDGE), normal: row ? [0, 1, 0] : outwards(angle), uv: [angle * OUTER, y + row * EDGE], line: forwards(angle), light: step };
    });

    // The step itself. It ends under the next one, whose light falls on it.
    patch(TREAD, tread.length - 1, 1, (column, row) => {
      const radius = row ? edgeRadius(tread[column]) - EDGE : INNER;
      const angle = tread[column] + (column ? 0 : EDGE / radius);
      const middle = (nose + last) / 2;
      const turn = angle - middle;
      // The lines run along the step, and every step has its own.
      const uv: [number, number] = [Math.cos(turn) * radius, Math.sin(turn) * radius + step * 0.73];
      return { place: at(angle, radius, y), normal: [0, 1, 0], uv, line: outwards(middle), light: step + 1, away: [last - angle, angle - nose] };
    });

    // The front: edge, small chamfer, lamp and the face behind it.
    const radii = [INNER, edgeRadius(nose)];
    const back = [INNER, edgeRadius(cut[0])];
    patch(PLAIN, 1, 1, (column, row) => {
      const height = row ? y - EDGE : y - NOSE;
      return { place: at(nose, radii[column], height), normal: backwards(nose), uv: [radii[column], height], line: outwards(nose), light: step };
    });
    patch(PLAIN, 1, 1, (column, row) => {
      const radius = radii[column] - (column && row ? EDGE : 0);
      return { place: at(nose + (row ? EDGE / radius : 0), radius, row ? y : y - EDGE), normal: row ? [0, 1, 0] : backwards(nose), uv: [radius, y + row * EDGE], line: outwards(nose), light: step };
    });
    patch(LAMP, 1, 1, (column, row) => {
      const radius = row ? back[column] : radii[column];
      return { place: at(row ? cut[0] : nose, radius, y - NOSE), normal: [0, -1, 0], uv: [radius, 0], line: outwards(nose), light: step };
    });
    patch(RISER, 1, 1, (column, row) => {
      const height = row ? y - NOSE : below;
      return { place: at(cut[0], back[column], height), normal: backwards(cut[0]), uv: [back[column], height], line: outwards(cut[0]), light: step, away: [y - NOSE - height, 0] };
    });
  });

  /* Both ends. */
  const first = line[0];
  const end = line[line.length - 1];
  patch(PLAIN, 1, 1, (column, row) => {
    const radius = column ? INNER : inside;
    const height = row ? top(first) : -0.4;
    return { place: at(first, radius, height), normal: backwards(first), uv: [radius, height], line: outwards(first) };
  });
  patch(PLAIN, 6, 1, (column, row) => {
    const [radius, low] = under(end, column);
    const height = row ? stepHeight(STEP_COUNT - 1) : low;
    return { place: at(end, radius + (column === 6 ? ROUND : 0), height), normal: forwards(end), uv: [radius, height], line: outwards(end), light: STEP_COUNT - 1 };
  });
  patch(PLAIN, 1, 1, (column, row) => {
    const radius = column ? INNER : inside;
    const height = row ? top(end) : rampHeight(end) - DEEP;
    return { place: at(end, radius, height), normal: forwards(end), uv: [radius, height], line: outwards(end) };
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('tangent', new THREE.Float32BufferAttribute(tangent, 4));
  geometry.setAttribute('aInfo', new THREE.Float32BufferAttribute(info, 4));
  geometry.setIndex(index);
  return { geometry, line, top };
};

export interface Staircase {
  group: THREE.Group;
  silver: THREE.MeshPhysicalMaterial;
  /** Sets the light under the front edge of one step. */
  shine: (step: number, color: THREE.Color, strength: number) => void;
  /** Sends the changed lights to the graphics card. */
  commit: () => void;
  /** A simple far-away copy, for the background. */
  copy: (scale: number) => THREE.Object3D;
  /** How clearly the far copies show, from 0 to 1. */
  far: THREE.IUniform<number>;
}

interface StaircaseOptions {
  grain: THREE.Texture;
  around: THREE.Texture;
  sky: SkyUniforms;
  bronze: THREE.Material;
  /** Turns a place in the world into a place in front of the door. */
  toDoor: THREE.Matrix4;
}

export const createStaircase = ({ grain, around: reflected, sky, bronze, toDoor }: StaircaseOptions): Staircase => {
  const levels = new Uint8Array(STEP_COUNT * 4);
  const lights = new THREE.DataTexture(levels, STEP_COUNT, 1);
  lights.minFilter = lights.magFilter = THREE.LinearFilter;

  const { geometry, line, top } = createShape(1);
  const silver = createSilver({
    grain, around: reflected, sky,
    uniforms: { uLights: { value: lights }, uToDoor: { value: toDoor } },
    head: /* glsl */ `
      varying vec4 vInfo;
      varying vec3 vPlace;`,
    vertex: /* glsl */ `
      vInfo = aInfo;
      vPlace = position;`,
    fragment: /* glsl */ `
      {
        int kind = int(vInfo.x + 0.5);
        float middle = length(vPlace.xz);
        float shade = 1.0;
        if (kind == 1) {
          vec3 lamp = lampOf(vInfo.y);
          float behind = max(vInfo.z, 0.0) * middle;
          // A line of light just above the step: strong at the back, soft towards the front.
          silverLight = lamp * (0.0156 / (0.0156 + behind * behind) + 0.055 / (0.6 + behind));
          shade = 0.5 + 0.5 * smoothstep(0.0, 0.3, middle - ${INNER.toFixed(2)});
          float front = vInfo.w * middle;
          float blur = fwidth(front) + 0.0005;
          float strip = smoothstep(0.036 - blur, 0.036 + blur, front) * smoothstep(0.058 + blur, 0.058 - blur, front) * smoothstep(0.02, 0.008, blur) * smoothstep(0.1, 0.103, middle - ${INNER.toFixed(2)});
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.36, 0.17), strip);
          metalnessFactor = mix(metalnessFactor, 0.55, strip);
          roughnessFactor = mix(roughnessFactor, 0.3, strip);
          // The open door throws its light on the floor in front of it.
          vec3 spot = (uToDoor * vec4(vPlace, 1.0)).xyz;
          float wide = 0.62 + max(spot.z, 0.0) * 0.3;
          float beam = smoothstep(wide + 0.1 + spot.z * 0.12, wide - 0.05 - spot.z * 0.05, abs(spot.x)) * smoothstep(-0.05, 0.05, spot.z) * exp(-spot.z * 0.55);
          silverLight += vec3(3.4, 2.15, 1.2) * beam * step(-0.4, spot.y);
        } else if (kind == 2) {
          vec3 lamp = lampOf(vInfo.y);
          float down = vInfo.z;
          silverLight = lamp * (0.0032 / (0.0032 + down * down) * 0.95 + 0.05);
          shade = 0.55 + 0.45 * smoothstep(0.125, 0.03, down);
        } else if (kind == 3) {
          silverLight = lampOf(vInfo.y) * 7.0;
        } else if (kind == 4) {
          vec3 lamp = lampOf(vInfo.y);
          float down = max(vInfo.z - 0.03, 0.0);
          silverLight = lamp * (0.011 / (0.011 + down * down) * 0.62 + 0.05);
          shade = 0.55 + 0.45 * smoothstep(0.0, 0.34, vInfo.w);
        } else {
          silverLight = lampOf(vInfo.y) * 0.03;
        }
        diffuseColor.rgb *= shade;
        silverLight *= diffuseColor.rgb;
      }`,
  });
  // The two shaders need different declarations, and both get the same head.
  const build = silver.onBeforeCompile;
  silver.onBeforeCompile = (shader, renderer) => {
    build.call(silver, shader, renderer);
    shader.vertexShader = shader.vertexShader.replace('varying vec4 vInfo;', 'attribute vec4 aInfo;\nvarying vec4 vInfo;');
    shader.fragmentShader = shader.fragmentShader.replace('varying vec3 vPlace;', /* glsl */ `varying vec3 vPlace;
      uniform sampler2D uLights;
      uniform mat4 uToDoor;
      vec3 lampOf(float step) { return texture2D(uLights, vec2((step + 0.5) / ${STEP_COUNT.toFixed(1)}, 0.5)).rgb * ${LIGHT_RANGE.toFixed(1)}; }`);
  };

  const ribbon = new THREE.Mesh(geometry, silver);
  const railLine = line.filter((angle) => wallHeight(angle) > 0.3).map((angle) => {
    const { x, y, z } = around(angle, INNER - WALL / 2, top(angle) + 0.014);
    return new THREE.Vector3(x, y, z);
  });
  const rail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railLine), 620, 0.034, 10), bronze);
  const group = new THREE.Group();
  group.add(ribbon, rail);
  [railLine[0], railLine[railLine.length - 1]].forEach((place) => {
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 14), bronze);
    knob.position.copy(place);
    group.add(knob);
  });
  group.children.forEach((mesh) => {
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
  });

  /* Far away only the outline and the small lights are left. */
  const farShape = createShape(0.3).geometry;
  const far: THREE.IUniform<number> = { value: 1 };
  const farSilver = new THREE.ShaderMaterial({
    uniforms: { ...sky, uShown: far },
    vertexShader: /* glsl */ `
      attribute vec4 aInfo;
      varying vec4 vInfo;
      varying vec3 vWay, vFacing;
      varying float vHeight, vRadius;
      void main() {
        vInfo = aInfo;
        vFacing = mat3(modelMatrix) * normal;
        vHeight = position.y;
        vRadius = length(position.xz);
        vec4 place = modelMatrix * vec4(position, 1.0);
        vWay = place.xyz - cameraPosition;
        gl_Position = projectionMatrix * viewMatrix * place;
      }`,
    fragmentShader: /* glsl */ `
      ${SKY}
      uniform float uShown;
      varying vec4 vInfo;
      varying vec3 vWay, vFacing;
      varying float vHeight, vRadius;
      void main() {
        int kind = int(vInfo.x + 0.5);
        float glow = kind == 2 ? 0.5 : kind == 3 ? 1.6 : kind == 1 ? 0.03 / (0.03 + pow(max(vInfo.z, 0.0) * vRadius, 2.0)) * 0.5 : kind == 4 ? 0.04 / (0.04 + vInfo.z * vInfo.z) * 0.5 : 0.0;
        vec3 air = skyAt(normalize(vWay));
        vec3 facing = vFacing / max(length(vFacing), 0.0001); // The lowest step ends in a point without a direction.
        vec3 mirrored = reflect(normalize(vWay), facing);
        // Silver: the sky once more, brighter where a side faces the light.
        vec3 color = mix(uMiddle * 0.3, skyAt(mirrored), smoothstep(-0.3, 0.2, mirrored.y)) * 0.6 + uHorizon * (0.05 + 0.3 * pow(max(dot(facing, normalize(vec3(-9.0, 21.0, 12.0))), 0.0), 2.0));
        color += vec3(1.0, 0.56, 0.26) * glow * 0.8 * (1.0 - uDay * 0.75);
        float haze = 1.0 - exp(-length(vWay) * 0.0125) * (0.3 + 0.7 * smoothstep(0.0, 8.0, vHeight));
        gl_FragColor = vec4(dithered(mix(color, air, haze)).rgb, uShown);
      }`,
    side: THREE.DoubleSide,
    transparent: true,
  });
  const copy = (scale: number) => {
    const mesh = new THREE.Mesh(farShape, farSilver);
    mesh.scale.setScalar(scale);
    mesh.frustumCulled = false;
    return mesh;
  };

  return {
    group, silver, copy, far,
    shine: (step, color, strength) => {
      const scale = (strength * 255) / LIGHT_RANGE;
      levels[step * 4] = Math.min(255, color.r * scale);
      levels[step * 4 + 1] = Math.min(255, color.g * scale);
      levels[step * 4 + 2] = Math.min(255, color.b * scale);
    },
    commit: () => {
      lights.needsUpdate = true;
    },
  };
};
