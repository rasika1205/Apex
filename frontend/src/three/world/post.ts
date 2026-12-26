import * as THREE from 'three';

/* ---------- One triangle that covers the whole picture ---------- */

const triangle = new THREE.BufferGeometry();
triangle.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
triangle.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const flatCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

export const createPass = (uniforms: Record<string, THREE.IUniform>, fragmentShader: string, blending: THREE.Blending = THREE.NoBlending) => {
  const material = new THREE.ShaderMaterial({
    uniforms, fragmentShader, blending, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  });
  const mesh = new THREE.Mesh(triangle, material);
  mesh.frustumCulled = false;
  return {
    uniforms,
    /** Builds the shader in the background. */
    prepare: (renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | null) => {
      renderer.setRenderTarget(target);
      return renderer.compileAsync(mesh, flatCamera);
    },
    draw: (renderer: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | null) => {
      renderer.setRenderTarget(target);
      renderer.render(mesh, flatCamera);
    },
    dispose: () => material.dispose(),
  };
};

/* ---------- The way from light to picture, as in a camera ---------- */

const LEVELS = 6;

/**
 * Draws the scene with its full range of brightness, lets the brightest parts glow, and then develops the picture:
 * exposure, a film curve, darker corners and a little grain.
 */
export const createPost = (renderer: THREE.WebGLRenderer) => {
  const precise = renderer.extensions.has('EXT_color_buffer_float');
  const kind = precise
    ? { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type }
    : { format: THREE.RGBAFormat, type: THREE.HalfFloatType };
  let scene = new THREE.WebGLRenderTarget(4, 4, { ...kind, samples: 4 } as THREE.RenderTargetOptions);
  const levels = Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(4, 4, { ...kind, depthBuffer: false } as THREE.RenderTargetOptions));

  const shrink = createPass(
    { uSource: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 } },
    /* glsl */ `
      uniform sampler2D uSource;
      uniform vec2 uTexel;
      uniform float uFirst;
      varying vec2 vUv;
      vec3 take(float x, float y) { return min(texture2D(uSource, vUv + vec2(x, y) * uTexel).rgb, vec3(40.0)); }
      // Single very bright points would flicker without this weight.
      vec3 calm(vec3 color) { return color / (1.0 + max(color.r, max(color.g, color.b)) * 0.5 * uFirst); }
      void main() {
        vec3 middle = calm((take(-1.0, 1.0) + take(1.0, 1.0) + take(-1.0, -1.0) + take(1.0, -1.0)) * 0.25);
        vec3 a = take(-2.0, 2.0), b = take(0.0, 2.0), c = take(2.0, 2.0), d = take(-2.0, 0.0), e = take(0.0, 0.0);
        vec3 f = take(2.0, 0.0), g = take(-2.0, -2.0), h = take(0.0, -2.0), i = take(2.0, -2.0);
        vec3 color = middle * 0.5
          + (calm((a + b + d + e) * 0.25) + calm((b + c + e + f) * 0.25) + calm((d + e + g + h) * 0.25) + calm((e + f + h + i) * 0.25)) * 0.125;
        if (uFirst > 0.5) {
          float peak = max(color.r, max(color.g, color.b));
          float soft = clamp(peak - 0.45, 0.0, 0.9);
          color *= 0.05 + max(soft * soft / 1.8, peak - 0.9) / max(peak, 0.0001);
        }
        gl_FragColor = vec4(max(color, 0.0), 1.0);
      }`
  );
  const grow = createPass(
    { uSource: { value: null }, uTexel: { value: new THREE.Vector2() } },
    /* glsl */ `
      uniform sampler2D uSource;
      uniform vec2 uTexel;
      varying vec2 vUv;
      vec3 take(float x, float y) { return texture2D(uSource, vUv + vec2(x, y) * uTexel).rgb; }
      void main() {
        vec3 color = take(0.0, 0.0) * 4.0
          + (take(-1.0, 0.0) + take(1.0, 0.0) + take(0.0, -1.0) + take(0.0, 1.0)) * 2.0
          + take(-1.0, -1.0) + take(1.0, -1.0) + take(-1.0, 1.0) + take(1.0, 1.0);
        gl_FragColor = vec4(color / 16.0 * 0.86, 1.0);
      }`,
    THREE.AdditiveBlending
  );
  const develop = createPass(
    {
      uScene: { value: null }, uGlow: { value: null }, uTime: { value: 0 }, uExposure: { value: 1 }, uGlowing: { value: 0.32 },
      uCorners: { value: 0.4 },
    },
    /* glsl */ `
      uniform sampler2D uScene, uGlow;
      uniform float uTime, uExposure, uGlowing, uCorners;
      varying vec2 vUv;

      const mat3 TO_WIDE = mat3(0.6274, 0.0691, 0.0164, 0.3293, 0.9195, 0.0880, 0.0433, 0.0113, 0.8956);
      const mat3 FROM_WIDE = mat3(1.6605, -0.1246, -0.0182, -0.5876, 1.1329, -0.1006, -0.0728, -0.0083, 1.1187);
      const mat3 INSET = mat3(
        0.856627153315983, 0.137318972929847, 0.11189821299995,
        0.0951212405381588, 0.761241990602591, 0.0767994186031903,
        0.0482516061458583, 0.101439036467562, 0.811302368396859);
      const mat3 OUTSET = mat3(
        1.1271005818144368, -0.1413297634984383, -0.14132976349843826,
        -0.11060664309660323, 1.157823702216272, -0.11060664309660294,
        -0.016493938717834573, -0.016493938717834257, 1.2519364065950405);

      // The AgX film curve: bright colours turn white slowly instead of burning out.
      vec3 film(vec3 color) {
        color = INSET * (TO_WIDE * color);
        color = clamp((log2(max(color, 1e-10)) + 12.47393) / 16.5, 0.0, 1.0);
        vec3 x2 = color * color, x4 = x2 * x2;
        color = 15.5 * x4 * x2 - 40.14 * x4 * color + 31.96 * x4 - 6.868 * x2 * color + 0.4298 * x2 + 0.1191 * color - 0.00232;
        float grey = dot(color, vec3(0.2126, 0.7152, 0.0722));
        color = pow(max(vec3(0.0), mix(vec3(grey), color, 1.22)), vec3(1.22));
        color = pow(max(vec3(0.0), OUTSET * color), vec3(2.2));
        return clamp(FROM_WIDE * color, 0.0, 1.0);
      }
      float hash(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * 0.1031);
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      void main() {
        vec2 out2 = vUv - 0.5;
        float far = dot(out2, out2);
        vec2 split = out2 * far * 0.0032; // Lenses bend red and blue a little differently.
        vec3 color = vec3(texture2D(uScene, vUv + split).r, texture2D(uScene, vUv).g, texture2D(uScene, vUv - split).b);
        color += texture2D(uGlow, vUv).rgb * uGlowing;
        color *= uExposure * (1.0 - smoothstep(0.08, 0.62, far) * uCorners);
        color = film(color);
        color = mix(color * 12.92, 1.055 * pow(color, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, color));
        float grain = hash(gl_FragCoord.xy + fract(uTime) * 311.0) + hash(gl_FragCoord.yx + fract(uTime * 1.7) * 173.0) - 1.0;
        gl_FragColor = vec4(color + grain * 0.01, 1.0);
      }`
  );

  return {
    settings: develop.uniforms,
    /** Shaders built after this call fit the pictures that draw() makes. */
    begin: () => renderer.setRenderTarget(scene),
    /** Builds its own shaders. */
    prepare: () => Promise.all([shrink.prepare(renderer, levels[0]), grow.prepare(renderer, levels[0]), develop.prepare(renderer, null)]),
    resize: (width: number, height: number, samples: number) => {
      if (scene.samples !== samples) {
        scene.dispose();
        scene = new THREE.WebGLRenderTarget(width, height, { ...kind, samples } as THREE.RenderTargetOptions);
      }
      scene.setSize(width, height);
      levels.forEach((level, i) => level.setSize(Math.max(2, width >> (i + 1)), Math.max(2, height >> (i + 1))));
    },
    draw: (view: THREE.Scene, camera: THREE.Camera) => {
      renderer.setRenderTarget(scene);
      renderer.render(view, camera);
      let source = scene;
      levels.forEach((level, i) => {
        shrink.uniforms.uSource.value = source.texture;
        shrink.uniforms.uTexel.value.set(1 / source.width, 1 / source.height);
        shrink.uniforms.uFirst.value = i ? 0 : 1;
        shrink.draw(renderer, level);
        source = level;
      });
      renderer.autoClear = false;
      for (let i = LEVELS - 1; i > 0; i--) {
        grow.uniforms.uSource.value = levels[i].texture;
        grow.uniforms.uTexel.value.set(1 / levels[i].width, 1 / levels[i].height);
        grow.draw(renderer, levels[i - 1]);
      }
      develop.uniforms.uScene.value = scene.texture;
      develop.uniforms.uGlow.value = levels[0].texture;
      develop.draw(renderer, null);
      renderer.autoClear = true;
    },
  };
};
