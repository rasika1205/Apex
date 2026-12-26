import * as THREE from 'three';
import { SKY } from './surroundings';
import type { SkyUniforms } from './surroundings';

export interface SilverOptions {
  grain: THREE.Texture;
  /** Soft boxes of light, which give the metal its form. */
  around: THREE.Texture;
  /** The sky, which it mirrors. */
  sky: SkyUniforms;
  rough?: number;
  /** More code for the vertex shader, and for the end of the material part of the fragment shader. */
  uniforms?: Record<string, THREE.IUniform>;
  head?: string;
  vertex?: string;
  fragment?: string;
}

/**
 * Brushed silver. Fine lines run along every piece and draw each light out across them.
 * Needs tangents along the lines, and texture coordinates in metres: along the lines and across them.
 */
export const createSilver = ({ grain, around, sky, rough = 0.34, uniforms = {}, head = '', vertex = '', fragment = '' }: SilverOptions) => {
  const material = new THREE.MeshPhysicalMaterial({
    color: '#dfe1e4', metalness: 1, roughness: rough, anisotropy: 0.78, anisotropyRotation: Math.PI / 2, envMap: around,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, sky, { uGrain: { value: grain } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${head}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        uniform sampler2D uGrain;
        ${SKY}
        vec3 silverLight;
        ${head}
        // The sky as brushed metal shows it: without details, and dark water below.
        vec3 mirrored(vec3 way) {
          float side = max(dot(normalize(way.xz + 0.0001), uSide) * 0.5 + 0.5, 0.0);
          vec3 low = mix(uMiddle, uHorizon, 0.35 + 0.65 * pow(side, 3.0)) + uGlow * pow(side, 7.0) * 0.8;
          vec3 up = mix(mix(low, uMiddle, smoothstep(0.0, 0.42, way.y)), uTop, smoothstep(0.25, 1.0, way.y));
          return mix(low * 0.16 + uMiddle * 0.06, up, smoothstep(-0.3, 0.16, way.y));
        }`)
      .replace('#include <metalnessmap_fragment>', /* glsl */ `#include <metalnessmap_fragment>
        float fine = texture2D(uGrain, vec2(vUv.x * 0.013, vUv.y * 0.9)).a;
        float wide = texture2D(uGrain, vec2(vUv.x * 0.027 + 0.3, vUv.y * 0.21)).a;
        float bands = texture2D(uGrain, vec2(vUv.x * 0.05, vUv.y * 1.3) + 0.6).g;
        float brushed = (fine - 0.5) * 0.5 + (wide - 0.5) * 0.42 + (bands - 0.5) * 0.5;
        float cloudy = texture2D(uGrain, vUv * 0.17).r;
        diffuseColor.rgb *= (0.9 + cloudy * 0.12 + brushed * mix(0.2, 0.5, uDay)) * mix(vec3(1.0), vec3(1.0, 0.96, 0.9), uDay);
        roughnessFactor = clamp(roughnessFactor + (cloudy - 0.5) * 0.16 - brushed * 0.24, 0.14, 1.0);
        silverLight = vec3(0.0);
        ${fragment}`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        // Every line leans a little to one side.
        normal = normalize(normal + tbn[1] * brushed * 0.34);`)
      .replace('#include <lights_fragment_maps>', /* glsl */ `#include <lights_fragment_maps>
        {
          vec3 across = material.anisotropyT;
          for (int i = -1; i <= 1; i++) {
            vec3 lean = normalize(geometryNormal + across * float(i) * 0.36);
            vec3 way = transformDirectionByInverseViewMatrix(reflect(-geometryViewDir, lean), viewMatrix);
            radiance += mirrored(way) * (i == 0 ? 0.5 : 0.25) * mix(1.0, 0.6, uDay);
          }
        }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += silverLight;');
  };
  return material;
};

/** Lines that run around a shape from the lathe, as on a turned piece. */
export const turnedLines = <T extends THREE.BufferGeometry>(geometry: T): T => {
  const { position, uv } = geometry.attributes;
  geometry.computeBoundingBox();
  const { x: radius, y: top } = geometry.boundingBox!.max;
  const lines = new Float32Array(position.count * 4);
  for (let i = 0; i < position.count; i++) {
    const turn = uv.getX(i) * Math.PI * 2;
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    uv.setXY(i, turn * radius, Math.hypot(x, z) + top - y);
    lines.set([Math.cos(turn), 0, -Math.sin(turn), 1], i * 4);
  }
  geometry.setAttribute('tangent', new THREE.BufferAttribute(lines, 4));
  return geometry;
};
