import * as THREE from 'three';

/**
 * A calculation without a result, such as 0 / 0, gives an invalid colour: a black dot in the picture, which the mirror in the
 * water spreads into a large black patch. With this as its last step, a shader never lets one through.
 * It looks at the bits of the numbers, because compilers may drop isnan(). Endless brightness would do the same harm.
 */
const check = (instead: string) => /* glsl */ `
  if (any(greaterThanEqual(floatBitsToUint(gl_FragColor) & 0x7fffffffu, uvec4(0x7f800000u)))) gl_FragColor = ${instead};
  gl_FragColor.rgb = min(gl_FragColor.rgb, 60.0);`; // A lamp close to polished metal gives more than the picture can store.

/* The last step of all materials that come with Three.js. In the haze of the scene a single dot does not show. */
THREE.ShaderChunk.dithering_fragment += /* glsl */ `
#ifdef USE_FOG
  ${check('vec4(fogColor, 1.0)')}
#else
  ${check('vec4(0.0)')}
#endif`;

/** Adds the check to all shaders of our own in a scene. Must run before they are built. */
export const keepValid = (scene: THREE.Object3D) => {
  const materials = new Set<THREE.ShaderMaterial>();
  scene.traverse((object) => {
    if ('material' in object && object.material instanceof THREE.ShaderMaterial) materials.add(object.material);
  });
  materials.forEach((material) => {
    material.fragmentShader = `${material.fragmentShader.replace('void main()', 'void paint()')}
      void main() {
        paint();${check('vec4(0.0)')}
      }`;
  });
};
