import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { breathe } from '../lib/turns';

/* Porcelain, graphite, nickel, bronze and gold: the materials that all objects have in common. */
export const SNOW = '#efe8db';
export const INK = '#22252d';
export const STEEL = '#b4b0aa';
export const GOLD = '#c8965c';
export const COIN = '#e8bd78';
export const LAMP = '#ffb27a';

/* ---------- Shapes and materials are shared by all models and live as long as the page ---------- */

const store = new Map<string, unknown>();

const once = <T>(key: string, make: () => T): T => {
  if (!store.has(key)) store.set(key, make());
  return store.get(key) as T;
};

export const box = (width: number, height: number, depth: number, radius = 0.06) =>
  once(`box ${width} ${height} ${depth} ${radius}`, () =>
    new RoundedBoxGeometry(width, height, depth, radius < 0.013 ? 1 : radius < 0.03 ? 2 : 3, Math.min(radius, width / 2, height / 2, depth / 2)));

export const ball = (radius: number, detail = 36) =>
  once(`ball ${radius} ${detail}`, () => new THREE.SphereGeometry(radius, detail, Math.ceil(detail * 0.7)));

export const pill = (radius: number, length: number) =>
  once(`pill ${radius} ${length}`, () => new THREE.CapsuleGeometry(radius, length, 8, 24));

export const ring = (radius: number, tube: number, arc = Math.PI * 2) =>
  once(`ring ${radius} ${tube} ${arc}`, () => new THREE.TorusGeometry(radius, tube, 20, Math.max(20, Math.ceil(arc * 16)), arc));

/** A disc or column with softly rounded edges, standing upright on the y axis. */
export const disc = (radius: number, height: number, edge = 0.04, topRadius = radius) =>
  once(`disc ${radius} ${height} ${edge} ${topRadius}`, () => {
    const half = height / 2;
    const profile = [new THREE.Vector2(0, -half)];
    for (let i = 0; i <= 4; i++) {
      const turn = (i / 4) * (Math.PI / 2);
      profile.push(new THREE.Vector2(radius - edge + Math.sin(turn) * edge, -half + edge - Math.cos(turn) * edge));
    }
    for (let i = 0; i <= 4; i++) {
      const turn = (i / 4) * (Math.PI / 2);
      profile.push(new THREE.Vector2(topRadius - edge + Math.cos(turn) * edge, half - edge + Math.sin(turn) * edge));
    }
    profile.push(new THREE.Vector2(0, half));
    return new THREE.LatheGeometry(profile, 72);
  });

export const turned = (key: string, points: [number, number][], segments = 72) =>
  once(`turned ${key}`, () => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), segments));

/** A flat outline given thickness and soft edges; its middle lies at z = 0. */
export const slab = (key: string, outline: () => THREE.Shape, depth: number, bevel = 0.025) =>
  once(`slab ${key}`, () =>
    new THREE.ExtrudeGeometry(outline(), {
      depth: depth - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 4, curveSegments: 24,
    }).translate(0, 0, bevel - depth / 2));

/** A flat rectangle with round corners, such as a card, a sheet or a sign. */
export const plate = (width: number, height: number, depth: number, corner: number, bevel = Math.min(0.03, depth / 3)) =>
  slab(`plate ${width} ${height} ${depth} ${corner} ${bevel}`, () => {
    const x = width / 2;
    const y = height / 2;
    const r = Math.min(corner, x, y);
    return new THREE.Shape()
      .moveTo(-x + r, -y).lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0, false)
      .lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2, false)
      .lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false)
      .lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false) as THREE.Shape;
  }, depth, bevel);

export const custom = <T extends THREE.BufferGeometry>(key: string, make: () => T) => once(`custom ${key}`, make);

interface PaintOptions {
  rough?: number;
  flat?: boolean;
  glow?: number;
  /** The clear lacquer on top, from 0 to 1. */
  coat?: number;
}

/** Porcelain and lacquer: a coloured body under a clear, polished coat. */
export const paint = (color: string, { rough = 0.5, flat = false, glow = 0, coat = 0.6 }: PaintOptions = {}) =>
  once(`paint ${color} ${rough} ${flat} ${glow} ${coat}`, () =>
    new THREE.MeshPhysicalMaterial({
      color, roughness: rough, flatShading: flat, emissive: color, emissiveIntensity: glow,
      clearcoat: coat, clearcoatRoughness: 0.16,
    }));

export const metal = (color: string, rough = 0.25, flat = false) =>
  once(`metal ${color} ${rough} ${flat}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 1, flatShading: flat }));

/** Fine lines side by side, each a little lighter or darker than the next. */
const brushedTexture = () =>
  once('brushed texture', () => {
    const canvas = document.createElement('canvas');
    canvas.width = 4;
    canvas.height = 256;
    const context = canvas.getContext('2d')!;
    for (let y = 0; y < 256; y++) {
      const shade = Math.round(255 * (0.72 + random(y) * 0.16 + random(Math.floor(y / 5) + 700) * 0.12));
      context.fillStyle = `rgb(${shade},${shade},${shade})`;
      context.fillRect(0, y, 4, 1);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 8;
    return texture;
  });

/** Brushed silver, as on the staircase. For shapes from brushedBox(). */
export const silver = () =>
  once('silver', () => {
    const material = new THREE.MeshPhysicalMaterial({
      color: '#eceef2', metalness: 1, roughness: 0.42, map: brushedTexture(), roughnessMap: brushedTexture(), anisotropy: 0.7, anisotropyRotation: Math.PI / 2,
    });
    material.onBeforeCompile = (shader) => {
      // It takes on only a little of the warm colour of the lamps. Otherwise it would look like copper.
      shader.fragmentShader = shader.fragmentShader.replace('#include <aomap_fragment>', `#include <aomap_fragment>
        vec3 grey = vec3(0.3, 0.6, 0.1);
        reflectedLight.directSpecular = mix(vec3(dot(reflectedLight.directSpecular, grey)), reflectedLight.directSpecular, 0.22) * vec3(0.95, 1.0, 1.07);
        reflectedLight.indirectSpecular = mix(vec3(dot(reflectedLight.indirectSpecular, grey)), reflectedLight.indirectSpecular, 0.22) * vec3(0.95, 1.0, 1.07);`);
    };
    return material;
  });

/** A box whose brushed lines run along its long side, which is z, and over the ends from left to right. */
export const brushedBox = (width: number, height: number, depth: number, radius: number) =>
  once(`brushed ${width} ${height} ${depth} ${radius}`, () => {
    const geometry = box(width, height, depth, radius).clone();
    const { position, normal, uv } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
      const [nx, ny, nz] = [Math.abs(normal.getX(i)), Math.abs(normal.getY(i)), Math.abs(normal.getZ(i))];
      if (nz > nx && nz > ny) uv.setXY(i, x, y);
      else uv.setXY(i, z, ny > nx ? x : y);
    }
    return geometry;
  });

/** Shines in its own colour, whatever the lights do. */
export const light = (color: string) =>
  once(`light ${color}`, () => new THREE.MeshBasicMaterial({ color, toneMapped: false }));

/** Nearly invisible, except where it mirrors a lamp. */
export const glass = (color: string, opacity = 0.12) =>
  once(`glass ${color} ${opacity}`, () => {
    const material = new THREE.MeshPhysicalMaterial({
      color, roughness: 0.03, metalness: 0, transparent: true, opacity, depthWrite: false, envMapIntensity: 1.5, side: THREE.FrontSide,
    });
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        'diffuseColor.a = clamp(diffuseColor.a + dot(totalSpecular, vec3(0.5)), 0.0, 1.0);\n#include <opaque_fragment>'
      );
    };
    return material;
  });

export const mix = (from: string, to: string, amount: number) =>
  `#${new THREE.Color(from).lerp(new THREE.Color(to), amount).getHexString()}`;

/* ---------- Building ---------- */

type Triple = [number, number, number];

export const part = (geometry: THREE.BufferGeometry, material: THREE.Material, position?: Triple, rotation?: Triple) => {
  const mesh = new THREE.Mesh(geometry, material);
  if (position) mesh.position.set(...position);
  if (rotation) mesh.rotation.set(...rotation);
  return mesh;
};

export const group = (...children: THREE.Object3D[]) => {
  const parent = new THREE.Group();
  if (children.length) parent.add(...children);
  return parent;
};

export const placed = <T extends THREE.Object3D>(object: T, position: Triple, rotation?: Triple, scale = 1) => {
  object.position.set(...position);
  if (rotation) object.rotation.set(...rotation);
  object.scale.setScalar(scale);
  return object;
};

const join = (meshes: THREE.Mesh[]) => {
  const count = meshes.reduce((sum, { geometry }) => sum + geometry.attributes.position.count, 0);
  const corners = meshes.reduce((sum, { geometry }) => sum + (geometry.index ?? geometry.attributes.position).count, 0);
  const [position, normal, uv, index] = [new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count * 2), new Uint32Array(corners)];
  const point = new THREE.Vector3();
  const turn = new THREE.Matrix3();
  let vertex = 0;
  let corner = 0;
  for (const { geometry, matrixWorld } of meshes) {
    const { position: places, normal: normals, uv: uvs } = geometry.attributes;
    const order = geometry.index;
    turn.getNormalMatrix(matrixWorld);
    for (let i = 0; i < places.count; i++) {
      point.fromBufferAttribute(places, i).applyMatrix4(matrixWorld).toArray(position, (vertex + i) * 3);
      point.fromBufferAttribute(normals, i).applyMatrix3(turn).normalize().toArray(normal, (vertex + i) * 3);
      if (uvs) uv.set([uvs.getX(i), uvs.getY(i)], (vertex + i) * 2);
    }
    const total = (order ?? places).count;
    for (let i = 0; i < total; i++) index[corner + i] = vertex + (order ? order.getX(i) : i);
    vertex += places.count;
    corner += total;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  return geometry;
};

/** Joins parts that never move against each other, so that the graphics card gets one piece for each material. */
export const solid = (key: string, ...parts: THREE.Object3D[]) => {
  const whole = group(...parts);
  whole.updateMatrixWorld(true);
  const pieces = new Map<THREE.Material, THREE.Mesh[]>();
  whole.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    pieces.set(object.material, [...(pieces.get(object.material) ?? []), object]);
  });
  return group(...[...pieces].map(([material, meshes]) =>
    new THREE.Mesh(once(`solid ${key} ${[...pieces.keys()].map(({ id }) => id)} ${material.id}`, () => join(meshes)), material)));
};

/* ---------- Light that is not a lamp: soft discs of colour ---------- */

const glowTexture = () =>
  once('glow texture', () => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const context = canvas.getContext('2d')!;
    const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (let i = 0; i <= 12; i++) {
      const distance = i / 12;
      gradient.addColorStop(distance, `rgba(255,255,255,${Math.pow(1 - distance, 2.4).toFixed(4)})`);
    }
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(canvas);
  });

export const createGlow = (color: string, size: number, opacity = 1) => {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTexture(), color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    })
  );
  sprite.scale.setScalar(size);
  return sprite;
};

/** The same soft disc lying flat, as light on a floor. */
export const createPool = (color: string, size: number, opacity = 1) => {
  const pool = new THREE.Mesh(
    custom('pool', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)),
    new THREE.MeshBasicMaterial({
      map: glowTexture(), color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    })
  );
  pool.scale.setScalar(size);
  return pool;
};

/** Light that runs down a wall from a hidden lamp at its top edge. Faces +z. */
export const createWash = (color: string, width: number, height: number, strength = 1) => {
  const material = once(`wash ${color} ${strength}`, () =>
    new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) }, uStrength: { value: strength } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uStrength;
        varying vec2 vUv;
        void main() {
          float down = 1.0 - vUv.y;
          float side = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
          gl_FragColor = vec4(uColor, clamp((0.02 / (0.02 + down * down) * 0.85 + 0.1 * vUv.y) * side * uStrength, 0.0, 1.0));
        }`,
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
    }));
  return new THREE.Mesh(custom(`wash ${width} ${height}`, () => new THREE.PlaneGeometry(width, height)), material);
};

type Wall = [color: string, strength: number, position: Triple, size: [number, number]];

/** What shiny surfaces reflect: soft boxes and thin lamps in a dark photo studio, or an evening sky over dark water. */
const ROOMS: Record<'gallery' | 'sky', { back: string; walls: Wall[]; blur: number }> = {
  gallery: {
    back: '#2e2a27',
    walls: [
      ['#ffe8cf', 0.95, [-9, -0.5, 3.5], [11, 8]],
      ['#fff6ea', 5.5, [-6, 5, 5], [4.2, 5.5]],
      ['#ffffff', 7, [0.5, 9, -1], [9, 1.5]],
      ['#ffc48f', 7, [8, 1.5, -2], [1.1, 9]],
      ['#c9dcff', 4.5, [-8, 0.5, -3], [1.2, 9]],
      ['#8f8a83', 0.8, [0, -7, 1], [14, 12]],
      ['#ffeedb', 0.8, [1, 1.5, 9], [12, 7]],
      ['#ffffff', 2.4, [3.5, 4, 8], [2.4, 1.1]],
    ],
    blur: 0.03,
  },
  sky: {
    back: '#1c2430',
    walls: [
      ['#8fa6c2', 1.1, [0, 9, 0], [16, 16]],
      ['#d9c2a6', 1, [0, 1.4, -9], [18, 3.4]],
      ['#6f8197', 0.8, [0, 1.4, 9], [18, 3.4]],
      ['#12161c', 1, [0, -6, 0], [20, 20]],
    ],
    blur: 0.12,
  },
};

/**
 * Builds the shaders for some drawing before it is done. Else the browser builds them during the drawing, and the whole
 * page waits for that: more than a second on a first visit.
 */
const prepare = async (renderer: THREE.WebGLRenderer, work: () => void) => {
  const jobs = new Map<unknown, () => Promise<unknown>>();
  const { render } = renderer;
  // Nothing is drawn yet. It is only noted what would be drawn, with which material and where to.
  renderer.render = (object, camera) => {
    const { material } = object as THREE.Mesh;
    const target = renderer.getRenderTarget();
    jobs.set(material ?? object, () => {
      if (material) (object as THREE.Mesh).material = material;
      renderer.setRenderTarget(target);
      return renderer.compileAsync(object, camera);
    });
  };
  try {
    work();
  } finally {
    renderer.render = render;
  }
  const building = [...jobs.values()].map((build) => build());
  renderer.setRenderTarget(null);
  await Promise.all(building);
};

export const createStudio = async (renderer: THREE.WebGLRenderer, kind: keyof typeof ROOMS) => {
  const { back, walls, blur } = ROOMS[kind];
  const room = new THREE.Scene();
  room.background = new THREE.Color(back);
  walls.forEach(([color, strength, position, size]) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(...size),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength), side: THREE.DoubleSide })
    );
    mesh.position.set(...position);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  });
  const generator = new THREE.PMREMGenerator(renderer);
  const draw = () => generator.fromScene(room, blur);
  let spare!: THREE.WebGLRenderTarget;
  await prepare(renderer, () => {
    spare = draw();
  });
  spare.dispose();
  const { texture } = draw();
  generator.dispose();
  room.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.geometry.dispose();
    object.material.dispose();
  });
  return texture;
};

/* ---------- Time ---------- */

/** Waits until the graphics card has done its work. Asking it something earlier would stop the whole page. */
export const settled = async (renderer: THREE.WebGLRenderer) => {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  do await breathe();
  while (mark && !gl.isContextLost() && gl.getSyncParameter(mark, gl.SYNC_STATUS) === gl.UNSIGNALED); // A lost card gives no answer at all.
  gl.deleteSync(mark);
};

/** Moves towards a goal at the same pace on slow and fast screens. */
export const approach = (value: number, goal: number, speed: number, delta: number) =>
  goal + (value - goal) * Math.exp(-speed * delta);

export const clamp = (value: number, low = 0, high = 1) => Math.min(high, Math.max(low, value));

export const smooth = (value: number) => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};

/** Always the same "random" number for the same seed. */
export const random = (seed: number) => {
  let h = Math.imul(seed | 0, 374761393) + 668265263;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
