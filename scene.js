/* ==========================================================================
   Noctiluca Lab — 3D hero scene
   Loaded dynamically by main.js. If this module fails (no WebGL, blocked
   CDN, context lost), the page falls back to CSS and stays fully readable.
   ========================================================================== */

import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const COLORS = {
  abyss: '#04060c',
  cyan: '#5ef2e0',
  violet: '#8b6cff',
  ember: '#ffb36b',
};

/**
 * Start the hero scene.
 * @param {HTMLCanvasElement} canvas
 * @param {{ reduced?: boolean, small?: boolean, onReady?: () => void }} options
 * @returns {{ dispose: () => void }}
 */
export function startScene(canvas, { reduced = false, small = false, onReady } = {}) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !small,
    alpha: false,
    powerPreference: 'high-performance',
  });

  const dpr = Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(COLORS.abyss, 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(new THREE.Color(COLORS.abyss), 0.075);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 0, 6.5);

  // Shared uniforms: every material reads from the same clock and pointer.
  const uniforms = {
    uTime: { value: 0 },
    uPointer: { value: new THREE.Vector2(0, 0) },
    uMix: { value: 0 }, // 0 → 1 as the page scrolls; warms the palette
    uCyan: { value: new THREE.Color(COLORS.cyan) },
    uViolet: { value: new THREE.Color(COLORS.violet) },
    uEmber: { value: new THREE.Color(COLORS.ember) },
    uPixelRatio: { value: dpr },
  };

  /* ----------------------------------------------------------------------
     1. Plankton field — additive point cloud drifting in a stretched shell
     ---------------------------------------------------------------------- */
  const count = small ? 1200 : 3000;
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const r = 4 + Math.random() * 9;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta) * 1.5;
    positions[i * 3 + 1] = r * Math.cos(phi) * 0.9;
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta) * 0.9 - 2;
    seeds[i] = Math.random();
  }

  const pointsGeo = new THREE.BufferGeometry();
  pointsGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  pointsGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

  const pointsMat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform vec2 uPointer;
      uniform float uPixelRatio;
      attribute float aSeed;
      varying float vAlpha;
      varying float vSeed;

      void main() {
        vec3 p = position;
        float t = uTime * 0.09 + aSeed * 6.2831;
        p.x += sin(t * 1.3 + p.y * 0.4) * 0.38;
        p.y += cos(t * 1.1 + p.x * 0.3) * 0.32;
        p.z += sin(t * 0.9 + p.x * 0.2) * 0.45;

        // Gentle push away from the pointer, in view space.
        vec2 toPointer = p.xy - uPointer * 4.0;
        float influence = 1.0 - smoothstep(0.0, 3.2, length(toPointer));
        p.xy += normalize(toPointer + 0.0001) * influence * 0.55;

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;

        float depthFade = clamp(1.0 - abs(mv.z) / 22.0, 0.0, 1.0);
        vAlpha = depthFade * (0.3 + 0.7 * aSeed);
        vSeed = aSeed;
        gl_PointSize = (1.0 + aSeed * 2.8) * (18.0 / -mv.z) * uPixelRatio;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCyan;
      uniform vec3 uViolet;
      uniform vec3 uEmber;
      uniform float uMix;
      varying float vAlpha;
      varying float vSeed;

      void main() {
        float d = length(gl_PointCoord - 0.5);
        float core = smoothstep(0.5, 0.0, d);
        float glow = core * core * core;
        vec3 tint = mix(uCyan, uViolet, vSeed * 0.8);
        tint = mix(tint, uEmber, uMix * 0.35 * step(0.82, vSeed));
        gl_FragColor = vec4(tint * glow * 1.7, glow * vAlpha);
      }
    `,
  });

  const plankton = new THREE.Points(pointsGeo, pointsMat);
  scene.add(plankton);

  /* ----------------------------------------------------------------------
     2. The organism — a displaced icosahedron with fresnel rim light
     ---------------------------------------------------------------------- */
  const organismGeo = new THREE.IcosahedronGeometry(1.35, small ? 28 : 48);
  const organismMat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform vec2 uPointer;
      varying vec3 vNormal;
      varying vec3 vView;
      varying float vDisp;

      float hash(vec3 p) {
        return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
      }
      float noise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float n000 = hash(i);
        float n100 = hash(i + vec3(1.0, 0.0, 0.0));
        float n010 = hash(i + vec3(0.0, 1.0, 0.0));
        float n110 = hash(i + vec3(1.0, 1.0, 0.0));
        float n001 = hash(i + vec3(0.0, 0.0, 1.0));
        float n101 = hash(i + vec3(1.0, 0.0, 1.0));
        float n011 = hash(i + vec3(0.0, 1.0, 1.0));
        float n111 = hash(i + vec3(1.0, 1.0, 1.0));
        return mix(
          mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
          mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
          f.z
        );
      }

      void main() {
        vec3 dir = normalize(position);
        float n1 = noise(dir * 1.6 + vec3(0.0, uTime * 0.25, 0.0));
        float n2 = noise(dir * 3.4 - vec3(uTime * 0.4));
        float disp = n1 * 0.46 + n2 * 0.13;
        disp += (uPointer.x * dir.x + uPointer.y * dir.y) * 0.05;
        vDisp = disp;

        vec3 displaced = position + dir * disp;
        vNormal = normalize(normalMatrix * dir);
        vec4 mv = modelViewMatrix * vec4(displaced, 1.0);
        vView = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCyan;
      uniform vec3 uViolet;
      uniform vec3 uEmber;
      uniform float uMix;
      varying vec3 vNormal;
      varying vec3 vView;
      varying float vDisp;

      void main() {
        vec3 n = normalize(vNormal);
        vec3 v = normalize(vView);
        float fres = pow(1.0 - max(dot(n, v), 0.0), 2.2);

        vec3 base = mix(uCyan, uViolet, smoothstep(0.05, 0.55, vDisp));
        base = mix(base, uEmber, uMix * 0.45);

        vec3 col = base * (0.10 + fres * 1.5) + uCyan * fres * 0.25;
        gl_FragColor = vec4(col, 0.94);
      }
    `,
  });

  const organism = new THREE.Mesh(organismGeo, organismMat);
  scene.add(organism);

  /* ----------------------------------------------------------------------
     3. Orbit rings — thin lines that give the organism a sense of scale
     ---------------------------------------------------------------------- */
  const ringA = new THREE.Mesh(
    new THREE.TorusGeometry(2.45, 0.006, 8, small ? 120 : 260),
    new THREE.MeshBasicMaterial({ color: COLORS.cyan, transparent: true, opacity: 0.45 })
  );
  ringA.rotation.set(Math.PI / 2.6, 0.2, 0.1);

  const ringB = new THREE.Mesh(
    new THREE.TorusGeometry(3.1, 0.004, 8, small ? 120 : 260),
    new THREE.MeshBasicMaterial({ color: COLORS.violet, transparent: true, opacity: 0.35 })
  );
  ringB.rotation.set(Math.PI / 3.4, -0.4, 0.5);

  scene.add(ringA, ringB);

  /* ----------------------------------------------------------------------
     Interaction, sizing, loop
     ---------------------------------------------------------------------- */
  const pointerTarget = new THREE.Vector2(0, 0);
  const onPointerMove = (event) => {
    pointerTarget.set(
      (event.clientX / window.innerWidth) * 2 - 1,
      -((event.clientY / window.innerHeight) * 2 - 1)
    );
  };
  if (!reduced) window.addEventListener('pointermove', onPointerMove, { passive: true });

  const resize = () => {
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Keep the organism framed on portrait phones.
    camera.position.z = width / height < 0.8 ? 8.2 : 6.5;
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener('resize', resize);

  const clock = new THREE.Clock();
  let elapsed = 0;
  let running = true;
  let rafId = 0;
  let readyFired = false;

  const scrollProgress = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    return max > 0 ? Math.min(Math.max(window.scrollY / max, 0), 1) : 0;
  };

  const frame = () => {
    rafId = requestAnimationFrame(frame);
    if (!running) return;

    const dt = Math.min(clock.getDelta(), 0.05);
    // Reduced motion: the ambient animation freezes; scroll and resize still update the frame.
    const speed = reduced ? 0 : 1;
    elapsed += dt * speed;

    const progress = scrollProgress();
    uniforms.uTime.value = elapsed;
    uniforms.uMix.value += (progress - uniforms.uMix.value) * 0.06;
    uniforms.uPointer.value.lerp(pointerTarget, 0.05);

    organism.rotation.y = elapsed * 0.12 + progress * Math.PI * 1.1;
    organism.rotation.x = Math.sin(elapsed * 0.2) * 0.12;
    plankton.rotation.y = -elapsed * 0.02;
    ringA.rotation.z = elapsed * 0.08;
    ringB.rotation.z = -elapsed * 0.05;

    camera.position.z += ((camera.aspect < 0.8 ? 8.2 : 6.5) - progress * 2.2 - camera.position.z) * 0.05;
    camera.lookAt(0, 0, 0);

    renderer.render(scene, camera);

    if (!readyFired) {
      readyFired = true;
      onReady?.();
    }
  };

  const onVisibility = () => {
    running = !document.hidden;
    if (running) clock.getDelta();
  };
  document.addEventListener('visibilitychange', onVisibility);

  const onContextLost = (event) => {
    event.preventDefault();
    running = false;
    document.documentElement.classList.add('no-webgl');
  };
  canvas.addEventListener('webglcontextlost', onContextLost);

  frame();

  return {
    dispose() {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      pointsGeo.dispose();
      pointsMat.dispose();
      organismGeo.dispose();
      organismMat.dispose();
      renderer.dispose();
    },
  };
}
