import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { measureStone } from './stone';

const WIDTH = 1.3;
const HEIGHT = 2.95;
const REACH = 4.4;

interface DoorOptions {
  stone: THREE.Material;
  bronze: THREE.Material;
  grain: THREE.Texture;
  toDoor: THREE.Matrix4;
}

/** The way in at the top of the stairs: a stone frame, a bronze leaf, and a bright morning behind it. It faces its own +z side. */
export const createDoor = ({ stone, bronze, grain, toDoor }: DoorOptions) => {
  const door = new THREE.Group();
  const block = (width: number, height: number, depth: number, x: number, y: number, z: number, material: THREE.Material, parent: THREE.Object3D = door) => {
    const mesh = new THREE.Mesh(measureStone(new RoundedBoxGeometry(width, height, depth, 2, Math.min(0.014, width / 3, height / 3, depth / 3))), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const jamb = 0.17;
  block(jamb, HEIGHT + jamb, 0.52, -(WIDTH + jamb) / 2, (HEIGHT + jamb) / 2, 0, stone);
  block(jamb, HEIGHT + jamb, 0.52, (WIDTH + jamb) / 2, (HEIGHT + jamb) / 2, 0, stone);
  block(WIDTH + 0.02, jamb, 0.52, 0, HEIGHT + jamb / 2, 0, stone);
  block(WIDTH, 0.024, 0.5, 0, 0.012, 0, bronze);

  const leafColor = new THREE.MeshStandardMaterial({ color: '#7a5337', roughness: 0.52, metalness: 0.75 });
  const hinge = new THREE.Group();
  hinge.position.set(WIDTH / 2 - 0.01, 0, 0.25);
  hinge.rotation.y = 1.98;
  door.add(hinge);
  block(WIDTH - 0.03, HEIGHT - 0.05, 0.05, -WIDTH / 2, HEIGHT / 2 + 0.01, 0, leafColor, hinge);
  [-1, 1].forEach((side) => {
    block(0.026, 1.15, 0.026, -WIDTH + 0.16, HEIGHT * 0.47, side * 0.085, bronze, hinge);
    [-0.45, 0.45].forEach((y) => block(0.02, 0.02, 0.07, -WIDTH + 0.16, HEIGHT * 0.47 + y, side * 0.05, bronze, hinge));
  });

  const sun = new THREE.Vector3(-0.1, 0.13, -1).normalize();
  const opening = new THREE.Mesh(
    new THREE.PlaneGeometry(WIDTH, HEIGHT),
    new THREE.ShaderMaterial({
      uniforms: { uToDoor: { value: toDoor }, uGrain: { value: grain }, uTime: { value: 0 }, uSun: { value: sun } },
      vertexShader: /* glsl */ `
        varying vec3 vPlace;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 place = modelMatrix * vec4(position, 1.0);
          vPlace = place.xyz;
          gl_Position = projectionMatrix * viewMatrix * place;
        }`,
      fragmentShader: /* glsl */ `
        uniform mat4 uToDoor;
        uniform sampler2D uGrain;
        uniform vec3 uSun;
        uniform float uTime;
        varying vec3 vPlace;
        varying vec2 vUv;
        void main() {
          // Looks through the frame into a sky of its own, so the view behind it moves with the camera.
          vec3 way = normalize((uToDoor * vec4(vPlace - cameraPosition, 0.0)).xyz);
          float cloud = texture2D(uGrain, vec2(way.x * 0.5 + uTime * 0.002, way.y * 1.7)).r * 0.6 + texture2D(uGrain, vec2(way.x * 1.1 - uTime * 0.003, way.y * 3.6 + 0.4)).g * 0.4;
          float sun = max(dot(way, uSun), 0.0);
          vec3 glow = vec3(3.2, 1.7, 0.7) * pow(sun, 60.0) + vec3(1.5, 0.7, 0.24) * pow(sun, 9.0);
          vec3 sky = mix(vec3(1.9, 1.02, 0.46), vec3(0.62, 0.86, 1.2), smoothstep(0.0, 0.42, way.y));
          sky = mix(sky, vec3(2.3, 1.55, 1.0), smoothstep(0.5, 0.72, cloud) * 0.6) + glow;
          sky += vec3(40.0, 27.0, 15.0) * smoothstep(0.9994, 0.9997, sun);
          // Below the horizon lies the sea, with the path of the sun on it.
          float down = max(-way.y, 0.0);
          float ripple = texture2D(uGrain, vec2(way.x * 2.2, 0.35 / (down + 0.02) + uTime * 0.02)).g;
          float close = smoothstep(18.0, 8.0, distance(cameraPosition, vPlace)); // From far away the ripples melt into one shine.
          float aside = (way.x / -way.z - uSun.x / -uSun.z) / (0.035 + down * 0.42);
          float path = exp(-aside * aside) * mix(0.3, smoothstep(0.42, 0.62, ripple), close);
          vec3 sea = mix(vec3(1.5, 0.86, 0.45), vec3(0.24, 0.32, 0.4), smoothstep(0.0, 0.3, down)) + glow * 0.35 + vec3(6.5, 4.0, 2.0) * path;
          vec3 color = mix(sky, sea, smoothstep(-0.0015, 0.0015, -way.y));
          color = mix(color, vec3(2.4, 1.4, 0.72), exp(-abs(way.y) * 38.0) * 0.55);
          gl_FragColor = vec4(color, 1.0);
        }`,
    })
  );
  opening.position.set(0, HEIGHT / 2, -0.2);
  door.add(opening);

  /* Light in the air in front of the opening. */
  const low = new THREE.Vector3(-2.5, 0, 0.01);
  const high = new THREE.Vector3(2.5, HEIGHT + 0.35, REACH);
  const beam = new THREE.Mesh(
    new THREE.BoxGeometry(high.x - low.x, high.y - low.y, high.z - low.z).translate((low.x + high.x) / 2, (low.y + high.y) / 2, (low.z + high.z) / 2),
    new THREE.ShaderMaterial({
      uniforms: { uLow: { value: low }, uHigh: { value: high }, uToDoor: { value: toDoor }, uGrain: { value: grain }, uTime: { value: 0 }, uStrength: { value: 1 } },
      vertexShader: /* glsl */ `
        uniform mat4 uToDoor;
        varying vec3 vLocal, vEye;
        void main() {
          vLocal = position;
          vEye = (uToDoor * vec4(cameraPosition, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uLow, uHigh;
        uniform sampler2D uGrain;
        uniform float uTime, uStrength;
        varying vec3 vLocal, vEye;
        void main() {
          vec3 way = normalize(vLocal - vEye);
          vec3 a = (uLow - vEye) / way, b = (uHigh - vEye) / way;
          vec3 near3 = min(a, b), far3 = max(a, b);
          float near = max(max(near3.x, near3.y), max(near3.z, 0.0));
          float far = min(far3.x, min(far3.y, far3.z));
          // At the outline of this box a ray can just miss it, and the sum below would grow without limit.
          if (far <= near) discard;
          float size = (far - near) / 14.0;
          float start = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          float light = 0.0;
          for (int i = 0; i < 14; i++) {
            vec3 place = vEye + way * (near + (float(i) + start) * size);
            float wide = 0.64 + place.z * 0.3;
            float inside = smoothstep(wide + 0.02 + place.z * 0.16, wide - 0.06 - place.z * 0.14, abs(place.x));
            float tall = ${HEIGHT.toFixed(2)} + place.z * 0.02;
            inside *= smoothstep(tall, tall - 0.12 - place.z * 0.3, place.y);
            inside *= smoothstep(0.0, 0.06 + place.z * 0.42, place.y); // Where the stairs go down again it must not end in an edge.
            float dust = 0.35 + 1.3 * textureLod(uGrain, vec2(place.x * 0.2 + place.z * 0.13, place.y * 0.26 - uTime * 0.006) + uTime * vec2(0.004, 0.0), 1.0).r;
            light += inside * exp(-place.z * 0.78) * dust * smoothstep(${REACH.toFixed(1)}, ${(REACH * 0.55).toFixed(2)}, place.z) * smoothstep(2.45, 1.9, abs(place.x));
          }
          gl_FragColor = vec4(vec3(1.0, 0.68, 0.4) * light * size * uStrength, 1.0);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    })
  );
  door.add(beam);

  const lamp = new THREE.PointLight('#ffb27a', 30, 24, 1.8);
  lamp.position.set(0, 1.7, 0.9);
  door.add(lamp);

  const views = [opening.material.uniforms, beam.material.uniforms];
  const noon = new THREE.Vector3().copy(sun);
  return {
    door,
    /** Where the sun stands in the end, seen from the door. */
    noon,
    /** "near" says how close the light has come: when it goes through the door, the sun rises. */
    update: (time: number, near: number) => {
      sun.copy(noon);
      sun.y -= (1 - near) * 0.11;
      sun.normalize();
      const breath = 1 + Math.sin(time * 0.8) * 0.03;
      views.forEach((uniforms) => (uniforms.uTime.value = time));
      beam.material.uniforms.uStrength.value = (0.42 + near * 0.2) * breath;
      lamp.intensity = (26 + near * 14) * breath;
    },
  };
};
