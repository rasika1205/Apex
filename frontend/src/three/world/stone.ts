import * as THREE from 'three';
import { createPass } from './post';

/** Noise without seams, drawn once by the graphics card. Red: large clouds, green: small ones, blue: pores, alpha: grain. */
export const createGrain = async (renderer: THREE.WebGLRenderer) => {
  const target = new THREE.WebGLRenderTarget(512, 512, {
    depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
    wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8,
  });
  const pass = createPass({}, /* glsl */ `
    varying vec2 vUv;
    float hash(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
      q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z);
    }
    float noise(vec2 p, float period) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
      return mix(
        mix(hash(mod(i, period)), hash(mod(i + vec2(1, 0), period)), f.x),
        mix(hash(mod(i + vec2(0, 1), period)), hash(mod(i + 1.0, period)), f.x), f.y);
    }
    float clouds(vec2 uv, float cells) {
      float sum = 0.0, weight = 0.5;
      for (int i = 0; i < 5; i++) {
        sum += noise(uv * cells, cells) * weight;
        cells *= 2.0;
        weight *= 0.5;
      }
      return sum / 0.96875;
    }
    void main() {
      float pores = smoothstep(0.63, 0.78, clouds(vUv + 0.7, 32.0));
      gl_FragColor = vec4(clouds(vUv, 4.0), clouds(vUv + 0.37, 16.0), pores, hash(gl_FragCoord.xy));
    }`);
  await pass.prepare(renderer, target);
  pass.draw(renderer, target);
  pass.dispose();
  renderer.setRenderTarget(null);
  return target.texture;
};

export interface StoneOptions {
  color: string;
  rough: number;
  grain: THREE.Texture;
  /** What the stone reflects. */
  around: THREE.Texture;
}

/** Honed limestone: soft clouds of colour, pores, and a surface that is not quite even. Needs texture coordinates in metres. */
export const createStone = ({ color, rough, grain, around }: StoneOptions) => {
  const material = new THREE.MeshStandardMaterial({ color, roughness: rough, envMap: around });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGrain = { value: grain };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vStone;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvStone = uv;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform sampler2D uGrain;\nvarying vec2 vStone;`)
      .replace('#include <metalnessmap_fragment>', /* glsl */ `#include <metalnessmap_fragment>
        vec3 large = texture2D(uGrain, vStone * 0.21).rgb;
        vec3 fine = texture2D(uGrain, vStone * 1.1 + 0.31).rgb;
        // Travertine is a sediment: fine layers run through every block.
        float layers = texture2D(uGrain, vStone * vec2(0.16, 1.9) + large.r * 0.05).g * 0.6 + texture2D(uGrain, vStone * vec2(0.45, 6.5)).g * 0.4;
        float pores = fine.b * smoothstep(0.5, 0.62, layers);
        diffuseColor.rgb *= 0.76 + large.r * 0.2 + layers * 0.24 - pores * 0.16;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.05, 0.95, 0.83), smoothstep(0.45, 0.62, layers) * 0.8);
        roughnessFactor = clamp(roughnessFactor + (large.r - 0.5) * 0.3 + pores * 0.25, 0.12, 1.0);
      `)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        {
          float relief = layers * 0.0011 + large.r * 0.0035 - pores * 0.0019;
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float area = dot(sx, r1);
          vec3 bent = abs(area) * normal - sign(area) * (dFdx(relief) * r1 + dFdy(relief) * r2);
          if (dot(bent, bent) > 0.0) normal = normalize(bent); // From exactly the side there is no area.
        }`);
  };
  return material;
};

/** Texture coordinates in metres for shapes with flat sides, taken from the side each face looks at. */
export const measureStone = <T extends THREE.BufferGeometry>(geometry: T): T => {
  const { position, normal } = geometry.attributes;
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const [nx, ny, nz] = [Math.abs(normal.getX(i)), Math.abs(normal.getY(i)), Math.abs(normal.getZ(i))];
    if (ny >= nx && ny >= nz) uv.set([x, z], i * 2);
    else if (nx >= nz) uv.set([z, y], i * 2);
    else uv.set([x, y], i * 2);
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
};
