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
  scene.fog = new THREE.FogExp2(0x07090e, 0.065);

  const camera = new THREE.PerspectiveCamera(
    45,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.1,
    100
  );
  camera.position.set(0, 0.2, 6.4);

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  // Atmospheric editorial lighting (Organimo dark rim + Cula crisp low-poly facets)
  const ambientLight = new THREE.AmbientLight(0xdbeafe, 0.38);
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(0xfbbf24, 2.6);
  keyLight.position.set(5, 6, 4);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(0x38bdf8, 4.5, 18);
  rimLight.position.set(-4.5, -2.5, 3);
  scene.add(rimLight);

  const emberLight = new THREE.PointLight(0xf97316, 3.2, 16);
  emberLight.position.set(3.5, -3.2, -2.5);
  scene.add(emberLight);

  // Main sculptural group
  const sculptureGroup = new THREE.Group();
  scene.add(sculptureGroup);

  // 1. Low-poly faceted globe
  const globeGeo = new THREE.IcosahedronGeometry(1.75, 2);
  const globeMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.35,
    metalness: 0.65,
    flatShading: true,
  });
  const globeMesh = new THREE.Mesh(globeGeo, globeMat);
  sculptureGroup.add(globeMesh);

  // 2. Crisp glowing wireframe meridian shell
  const wireGeo = new THREE.IcosahedronGeometry(1.88, 2);
  const wireMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    wireframe: true,
    transparent: true,
    opacity: 0.24,
  });
  const wireMesh = new THREE.Mesh(wireGeo, wireMat);
  sculptureGroup.add(wireMesh);

  // 3. Outer tilted orbital rings (representing Astro Islands orbiting static core)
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
    opacity: 0.32,
  });
  const ringSecondary = new THREE.Mesh(ringSecondaryGeo, ringSecondaryMat);
  ringSecondary.rotation.x = -Math.PI * 0.28;
  ringSecondary.rotation.z = Math.PI * 0.2;
  sculptureGroup.add(ringSecondary);

  // 4. Orbiting category crystal satellites (5 category nodes)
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

  // 5. Atmospheric particle field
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

  // Smooth scrolling with Lenis + GSAP ScrollTrigger sync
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
    camY: 0.2,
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
        camZ: 3.8,
        camY: 0.1,
        rotY: Math.PI * 2.35,
        rotX: 0.12,
        wireOpacity: 0.5,
        duration: 1,
        ease: 'none',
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

  const animate = (now: number) => {
    const dt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;
    elapsed += prefersReducedMotion ? dt * 0.25 : dt;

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
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('resize', handleResize);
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
