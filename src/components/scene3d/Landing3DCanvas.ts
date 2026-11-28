import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

interface SceneCleanupHandle {
  destroy: () => void;
}

let activeHandle: SceneCleanupHandle | null = null;
let lifecycleListenersBound = false;

const WAVE_VERTEX_SHADER = `
  uniform float uTime;
  varying float vElevation;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float wave1 = sin(pos.x * 0.48 + uTime * 0.85) * 0.34;
    float wave2 = cos(pos.y * 0.55 - uTime * 0.65) * 0.28;
    float ripple = sin(length(pos.xy) * 0.65 - uTime * 1.1) * 0.16;
    pos.z += wave1 + wave2 + ripple;
    vElevation = pos.z;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const WAVE_FRAGMENT_SHADER = `
  uniform float uTime;
  varying float vElevation;
  varying vec2 vUv;

  void main() {
    float gridX = abs(fract(vUv.x * 36.0 - 0.5) - 0.5) / fwidth(vUv.x * 36.0);
    float gridY = abs(fract(vUv.y * 36.0 - 0.5) - 0.5) / fwidth(vUv.y * 36.0);
    float line = 1.0 - min(min(gridX, gridY), 1.0);

    vec3 deep = vec3(0.03, 0.05, 0.09);
    vec3 cyan = vec3(0.22, 0.74, 0.97);
    vec3 amber = vec3(0.96, 0.62, 0.04);

    float mixFactor = smoothstep(-0.55, 0.65, vElevation);
    vec3 glowColor = mix(cyan, amber, mixFactor);
    vec3 color = mix(deep, glowColor, line * 0.72);

    float dist = distance(vUv, vec2(0.5));
    float alpha = smoothstep(0.55, 0.14, dist) * (0.28 + line * 0.42);
    gl_FragColor = vec4(color, alpha);
  }
`;

const FRESNEL_VERTEX_SHADER = `
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const FRESNEL_FRAGMENT_SHADER = `
  uniform vec3 uColor;
  uniform float uIntensity;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    float fresnel = pow(1.0 - max(dot(normalize(vNormal), normalize(vViewDir)), 0.0), 2.8);
    gl_FragColor = vec4(uColor, fresnel * uIntensity);
  }
`;

function disposeSceneResources(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
  scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
      obj.geometry?.dispose();
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of materials) {
        mat?.dispose();
      }
    }
  });
  renderer.dispose();
}

function updateRailAndTelemetry(activeIndex: number) {
  const dots = document.querySelectorAll<HTMLElement>('[data-chapter-dot]');
  dots.forEach((dot, idx) => {
    const isCurrent = idx === activeIndex;
    dot.setAttribute('aria-current', isCurrent ? 'true' : 'false');
    dot.classList.toggle('bg-amber-400', isCurrent);
    dot.classList.toggle('scale-125', isCurrent);
    dot.classList.toggle('bg-white/25', !isCurrent);
  });

  const chapterLabel = document.getElementById('webgl-chapter-label');
  if (chapterLabel) {
    chapterLabel.textContent = `0${activeIndex + 1}/04`;
  }
}

function mountLandingScene(): SceneCleanupHandle | null {
  const canvas = document.getElementById('landing-3d-canvas') as HTMLCanvasElement | null;
  if (!canvas) return null;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fallbackBanner = document.getElementById('webgl-fallback-glow');

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch {
    fallbackBanner?.classList.remove('hidden');
    return null;
  }

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x07090e, 0.06);

  const camera = new THREE.PerspectiveCamera(
    45,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.1,
    100
  );
  camera.position.set(0, 0.25, 6.4);

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  // Lighting
  scene.add(new THREE.AmbientLight(0xdbeafe, 0.4));

  const keyLight = new THREE.DirectionalLight(0xfbbf24, 2.7);
  keyLight.position.set(5, 6, 4);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(0x38bdf8, 4.6, 18);
  rimLight.position.set(-4.5, -2.5, 3);
  scene.add(rimLight);

  const emberLight = new THREE.PointLight(0xf97316, 3.2, 16);
  emberLight.position.set(3.5, -3.2, -2.5);
  scene.add(emberLight);

  // Main sculpture group
  const sculptureGroup = new THREE.Group();
  scene.add(sculptureGroup);

  // 1. Low-poly faceted globe
  const globeGeo = new THREE.IcosahedronGeometry(1.72, 2);
  const globeMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.34,
    metalness: 0.68,
    flatShading: true,
  });
  const globeMesh = new THREE.Mesh(globeGeo, globeMat);
  sculptureGroup.add(globeMesh);

  // 2. GLSL Fresnel atmospheric rim halo
  const fresnelGeo = new THREE.SphereGeometry(2.04, 36, 36);
  const fresnelMat = new THREE.ShaderMaterial({
    vertexShader: FRESNEL_VERTEX_SHADER,
    fragmentShader: FRESNEL_FRAGMENT_SHADER,
    uniforms: {
      uColor: { value: new THREE.Color(0xf59e0b) },
      uIntensity: { value: 0.72 },
    },
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const fresnelMesh = new THREE.Mesh(fresnelGeo, fresnelMat);
  sculptureGroup.add(fresnelMesh);

  // 3. Wireframe meridian shell
  const wireGeo = new THREE.IcosahedronGeometry(1.88, 2);
  const wireMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    wireframe: true,
    transparent: true,
    opacity: 0.24,
  });
  const wireMesh = new THREE.Mesh(wireGeo, wireMat);
  sculptureGroup.add(wireMesh);

  // 4. Orbital rings
  const ringGeo = new THREE.TorusGeometry(2.65, 0.014, 12, 120);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.45,
  });
  const ringPrimary = new THREE.Mesh(ringGeo, ringMat);
  ringPrimary.rotation.x = Math.PI * 0.36;
  ringPrimary.rotation.y = Math.PI * 0.14;
  sculptureGroup.add(ringPrimary);

  const ringSecondaryGeo = new THREE.TorusGeometry(3.15, 0.01, 10, 120);
  const ringSecondaryMat = new THREE.MeshBasicMaterial({
    color: 0xa855f7,
    transparent: true,
    opacity: 0.34,
  });
  const ringSecondary = new THREE.Mesh(ringSecondaryGeo, ringSecondaryMat);
  ringSecondary.rotation.x = -Math.PI * 0.28;
  ringSecondary.rotation.z = Math.PI * 0.2;
  sculptureGroup.add(ringSecondary);

  // 5. Five category satellites
  const satelliteColors = [0x38bdf8, 0xfbbf24, 0x10b981, 0xf43f5e, 0xa855f7];
  const satellites: THREE.Mesh[] = [];
  const satGeo = new THREE.OctahedronGeometry(0.16, 0);

  satelliteColors.forEach((hex, index) => {
    const satMat = new THREE.MeshStandardMaterial({
      color: hex,
      emissive: hex,
      emissiveIntensity: 0.55,
      roughness: 0.2,
      metalness: 0.5,
      flatShading: true,
    });
    const sat = new THREE.Mesh(satGeo, satMat);
    const angle = (index / satelliteColors.length) * Math.PI * 2;
    sat.position.set(Math.cos(angle) * 2.65, Math.sin(angle) * 0.85, Math.sin(angle) * 2.65);
    sculptureGroup.add(sat);
    satellites.push(sat);
  });

  // 6. Custom GLSL Topographic Wave Grid below sculpture
  const waveGeo = new THREE.PlaneGeometry(24, 24, 64, 64);
  const waveMat = new THREE.ShaderMaterial({
    vertexShader: WAVE_VERTEX_SHADER,
    fragmentShader: WAVE_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const waveMesh = new THREE.Mesh(waveGeo, waveMat);
  waveMesh.rotation.x = -Math.PI * 0.44;
  waveMesh.position.set(0, -2.55, -1.2);
  scene.add(waveMesh);

  // 7. Atmospheric particles
  const particleCount = prefersReducedMotion ? 220 : 850;
  const positions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 18;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 14;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 14 - 1.5;
  }
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const particleMat = new THREE.PointsMaterial({
    color: 0xfde68a,
    size: 0.032,
    transparent: true,
    opacity: 0.6,
  });
  const particleField = new THREE.Points(particleGeo, particleMat);
  scene.add(particleField);

  // Smooth scrolling with Lenis + GSAP ScrollTrigger
  let lenis: Lenis | null = null;
  if (!prefersReducedMotion) {
    lenis = new Lenis({
      duration: 1.15,
      smoothWheel: true,
      wheelMultiplier: 0.95,
    });
    lenis.on('scroll', ScrollTrigger.update);
  }

  const scrollState = {
    camX: 0,
    camY: 0.25,
    camZ: 6.4,
    groupX: window.innerWidth >= 1024 ? 1.35 : 0,
    groupY: 0,
    rotY: 0,
    rotX: 0.15,
    wireOpacity: 0.24,
  };

  sculptureGroup.position.set(scrollState.groupX, scrollState.groupY, 0);

  const chapterWrapper = document.getElementById('scrolly-chapters');
  const timeline = gsap.timeline({
    scrollTrigger: chapterWrapper
      ? {
          trigger: chapterWrapper,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 1.1,
        }
      : undefined,
  });

  if (chapterWrapper) {
    timeline
      .to(scrollState, {
        groupX: window.innerWidth >= 1024 ? -1.4 : 0,
        groupY: -0.15,
        camZ: 5.2,
        rotY: Math.PI * 0.75,
        rotX: 0.42,
        wireOpacity: 0.42,
        duration: 1,
        ease: 'none',
      })
      .to(scrollState, {
        groupX: 0,
        groupY: 0.35,
        camZ: 4.55,
        camY: 0.45,
        rotY: Math.PI * 1.55,
        rotX: -0.25,
        wireOpacity: 0.3,
        duration: 1,
        ease: 'none',
      })
      .to(scrollState, {
        groupX: 0,
        groupY: 0.9,
        camZ: 3.85,
        camY: 0.1,
        rotY: Math.PI * 2.35,
        rotX: 0.12,
        wireOpacity: 0.5,
        duration: 1,
        ease: 'none',
      });
  }

  // Chapter rail tracking & click-to-chapter navigation
  const chapterIds = ['chapter-hero', 'chapter-pulse', 'chapter-featured', 'chapter-enter'];
  chapterIds.forEach((id, idx) => {
    const el = document.getElementById(id);
    if (!el) return;
    ScrollTrigger.create({
      trigger: el,
      start: 'top center',
      end: 'bottom center',
      onEnter: () => updateRailAndTelemetry(idx),
      onEnterBack: () => updateRailAndTelemetry(idx),
    });
  });
  updateRailAndTelemetry(0);

  const railButtons = document.querySelectorAll<HTMLButtonElement>('[data-chapter-target]');
  const railClickHandlers: Array<{ btn: HTMLButtonElement; fn: () => void }> = [];
  railButtons.forEach((btn) => {
    const fn = () => {
      const targetId = btn.dataset.chapterTarget;
      const targetEl = targetId ? document.getElementById(targetId) : null;
      if (!targetEl) return;
      if (lenis) {
        lenis.scrollTo(targetEl, { offset: -40 });
      } else {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };
    btn.addEventListener('click', fn);
    railClickHandlers.push({ btn, fn });
  });

  // Subtle reveal choreography for chapter cards
  const revealTweens: gsap.core.Tween[] = [];
  if (!prefersReducedMotion) {
    document.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el) => {
      const tw = gsap.from(el, {
        y: 28,
        opacity: 0,
        duration: 0.75,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: el,
          start: 'top 84%',
          once: true,
        },
      });
      revealTweens.push(tw);
    });
  }

  let pointerX = 0;
  let pointerY = 0;
  const handlePointerMove = (e: PointerEvent) => {
    pointerX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 0.45;
    pointerY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 0.3;
  };
  window.addEventListener('pointermove', handlePointerMove, { passive: true });

  const handleResize = () => {
    camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    ScrollTrigger.refresh();
  };
  window.addEventListener('resize', handleResize);

  const tickerFn = (timeSec: number) => {
    lenis?.raf(timeSec * 1000);
  };
  if (lenis) {
    gsap.ticker.add(tickerFn);
    gsap.ticker.lagSmoothing(0);
  }

  let rafId = 0;
  let elapsed = 0;
  let lastNow = performance.now();
  let frameCounter = 0;

  const fpsBadge = document.getElementById('webgl-fps-badge');
  const fpsInterval = window.setInterval(() => {
    if (fpsBadge) {
      fpsBadge.textContent = `${Math.min(144, frameCounter * 2)} FPS`;
    }
    frameCounter = 0;
  }, 500);

  const animate = (now: number) => {
    const dt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;
    elapsed += prefersReducedMotion ? dt * 0.25 : dt;
    frameCounter++;

    waveMat.uniforms.uTime.value = elapsed;

    sculptureGroup.position.x += (scrollState.groupX - sculptureGroup.position.x) * 0.08;
    sculptureGroup.position.y += (scrollState.groupY - sculptureGroup.position.y) * 0.08;
    sculptureGroup.rotation.y = scrollState.rotY + elapsed * 0.16 + pointerX * 0.35;
    sculptureGroup.rotation.x = scrollState.rotX + pointerY * 0.25;

    wireMesh.rotation.y = -elapsed * 0.1;
    wireMat.opacity = scrollState.wireOpacity;
    ringPrimary.rotation.z = elapsed * 0.18;
    ringSecondary.rotation.y = -elapsed * 0.14;

    satellites.forEach((sat, idx) => {
      const orbitAngle = elapsed * (0.42 + idx * 0.05) + (idx * Math.PI * 2) / satellites.length;
      const radius = 2.65;
      sat.position.x = Math.cos(orbitAngle) * radius;
      sat.position.z = Math.sin(orbitAngle) * radius;
      sat.position.y = Math.sin(orbitAngle * 2 + idx) * 0.55;
      sat.rotation.x += dt * 0.9;
      sat.rotation.y += dt * 1.1;
    });

    particleField.rotation.y = elapsed * 0.02;

    camera.position.x += (scrollState.camX + pointerX * 0.3 - camera.position.x) * 0.07;
    camera.position.y += (scrollState.camY - pointerY * 0.25 - camera.position.y) * 0.07;
    camera.position.z += (scrollState.camZ - camera.position.z) * 0.07;
    camera.lookAt(sculptureGroup.position.x * 0.35, sculptureGroup.position.y * 0.35, 0);

    renderer.render(scene, camera);
    rafId = requestAnimationFrame(animate);
  };

  rafId = requestAnimationFrame(animate);

  return {
    destroy: () => {
      cancelAnimationFrame(rafId);
      clearInterval(fpsInterval);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('resize', handleResize);
      railClickHandlers.forEach(({ btn, fn }) => btn.removeEventListener('click', fn));
      revealTweens.forEach((tw) => tw.kill());
      if (lenis) {
        gsap.ticker.remove(tickerFn);
        lenis.destroy();
      }
      timeline.kill();
      ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
      disposeSceneResources(scene, renderer);
    },
  };
}

export function initLanding3DBootstrap() {
  if (lifecycleListenersBound) return;
  lifecycleListenersBound = true;

  const start = () => {
    activeHandle?.destroy();
    activeHandle = mountLandingScene();
  };

  const teardown = () => {
    activeHandle?.destroy();
    activeHandle = null;
  };

  document.addEventListener('astro:page-load', start);
  document.addEventListener('astro:before-swap', teardown);
}
