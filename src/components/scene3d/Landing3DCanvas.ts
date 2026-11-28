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

const WATER_VERTEX_SHADER = `
  uniform float uTime;
  varying vec2 vUv;
  varying float vWave;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float w1 = sin(pos.x * 0.75 + uTime * 0.9) * 0.07;
    float w2 = cos(pos.y * 0.85 - uTime * 0.7) * 0.06;
    pos.z += w1 + w2;
    vWave = pos.z;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const WATER_FRAGMENT_SHADER = `
  uniform float uTime;
  varying vec2 vUv;
  varying float vWave;

  void main() {
    vec2 centered = vUv - vec2(0.5);
    float dist = length(centered);

    vec3 deepTeal = vec3(0.11, 0.56, 0.68);
    vec3 skyCyan = vec3(0.62, 0.90, 0.96);
    float shimmer = smoothstep(-0.08, 0.11, vWave);
    float caustic = sin(vUv.x * 48.0 + uTime * 1.1) * cos(vUv.y * 48.0 - uTime * 0.9);
    vec3 col = mix(deepTeal, skyCyan, shimmer * 0.72 + max(0.0, caustic) * 0.14);

    float alpha = smoothstep(0.50, 0.16, dist) * 0.78;
    gl_FragColor = vec4(col, alpha);
  }
`;

const ARC_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ARC_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform float uOffset;
  uniform vec3 uBaseColor;
  uniform vec3 uPulseColor;
  varying vec2 vUv;

  void main() {
    float head = fract(uTime * 0.26 + uOffset);
    float dist = abs(vUv.x - head);
    float wrapDist = min(dist, 1.0 - dist);
    float pulse = smoothstep(0.14, 0.0, wrapDist);
    vec3 col = mix(uBaseColor, uPulseColor, pulse);
    float alpha = 0.25 + pulse * 0.75;
    gl_FragColor = vec4(col, alpha);
  }
`;

function terrainElevation(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const basinMask = THREE.MathUtils.smoothstep(r, 3.6, 9.2);
  const ridge1 = Math.sin(x * 0.36 + 0.5) * Math.cos(z * 0.34 - 0.3) * 1.45;
  const ridge2 = Math.sin((x + z) * 0.52) * 0.65;
  const ridge3 = Math.cos(x * 0.92 - z * 0.78) * 0.32;
  const peak = (ridge1 + ridge2 + ridge3 + 0.55) * basinMask;
  const outerFade = 1.0 - THREE.MathUtils.smoothstep(r, 14.5, 19.0);
  return (peak - 1.35 * (1.0 - basinMask)) * outerFade - 0.5;
}

function disposeSceneResources(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
  scene.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.InstancedMesh ||
      obj instanceof THREE.Points ||
      obj instanceof THREE.Line
    ) {
      obj.geometry?.dispose();
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of materials) {
        mat?.dispose();
      }
    }
  });
  renderer.dispose();
}

function updateRail(activeIndex: number) {
  const dots = document.querySelectorAll<HTMLElement>('[data-chapter-dot]');
  dots.forEach((dot, idx) => {
    const current = idx === activeIndex;
    dot.setAttribute('aria-current', current ? 'true' : 'false');
    dot.classList.toggle('bg-amber-600', current);
    dot.classList.toggle('scale-125', current);
    dot.classList.toggle('bg-zinc-900/25', !current);
  });

  const label = document.getElementById('webgl-chapter-label');
  if (label) {
    label.textContent = `0${activeIndex + 1} / 04`;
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
  scene.fog = new THREE.FogExp2(0xeaf1f8, 0.025);

  const camera = new THREE.PerspectiveCamera(
    44,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.1,
    120
  );
  camera.position.set(0, 2.2, 8.6);

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  // Bright Editorial Daylight Lighting
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 1.45);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff7ed, 2.1);
  sunLight.position.set(8, 12, 7);
  scene.add(sunLight);

  const skyFill = new THREE.DirectionalLight(0x93c5fd, 1.3);
  skyFill.position.set(-9, 6, -5);
  scene.add(skyFill);

  const brassRim = new THREE.PointLight(0xf59e0b, 2.2, 22);
  brassRim.position.set(2.5, 2.6, 2.5);
  scene.add(brassRim);

  // World root for gentle global tilt/drift
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  // 1. Sculpted Low-Poly Glacial Archipelago Terrain
  const terrainGeo = new THREE.PlaneGeometry(38, 38, 72, 72);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    posAttr.setY(i, terrainElevation(x, z));
  }
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.58,
    metalness: 0.05,
    flatShading: true,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  worldGroup.add(terrainMesh);

  const contourMat = new THREE.MeshBasicMaterial({
    color: 0x64748b,
    wireframe: true,
    transparent: true,
    opacity: 0.11,
  });
  const contourMesh = new THREE.Mesh(terrainGeo, contourMat);
  contourMesh.position.y = 0.015;
  worldGroup.add(contourMesh);

  // 2. Translucent Turquoise Crystalline Water Plane (Cula-inspired)
  const waterGeo = new THREE.PlaneGeometry(36, 36, 56, 56);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.ShaderMaterial({
    vertexShader: WATER_VERTEX_SHADER,
    fragmentShader: WATER_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = -0.82;
  worldGroup.add(waterMesh);

  // 3. Instanced Architectural Pines on Elevated Slopes
  const pinePositions: Array<{ x: number; y: number; z: number; scale: number }> = [];
  for (let i = 0; i < 160 && pinePositions.length < 44; i++) {
    const angle = i * 2.399963; // golden angle
    const radius = 5.0 + ((i * 1.37) % 10.2);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = terrainElevation(x, z);
    if (y > -0.35 && y < 1.35) {
      pinePositions.push({ x, y, z, scale: 0.75 + ((i * 17) % 10) * 0.06 });
    }
  }

  const pineGeo = new THREE.ConeGeometry(0.18, 0.72, 6);
  pineGeo.translate(0, 0.36, 0);
  const pineMat = new THREE.MeshStandardMaterial({
    color: 0x2b6c6f,
    roughness: 0.7,
    metalness: 0.05,
    flatShading: true,
  });
  const pineInstances = new THREE.InstancedMesh(pineGeo, pineMat, Math.max(1, pinePositions.length));
  const dummy = new THREE.Object3D();
  pinePositions.forEach((p, idx) => {
    dummy.position.set(p.x, p.y - 0.05, p.z);
    dummy.rotation.set(0, idx * 0.9, 0);
    dummy.scale.setScalar(p.scale);
    dummy.updateMatrix();
    pineInstances.setMatrixAt(idx, dummy.matrix);
  });
  pineInstances.instanceMatrix.needsUpdate = true;
  worldGroup.add(pineInstances);

  // 4. Instanced Drifting Low-Poly Cloud Clusters
  const cloudCount = 26;
  const cloudGeo = new THREE.IcosahedronGeometry(0.52, 0);
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
    metalness: 0,
    transparent: true,
    opacity: 0.75,
    flatShading: true,
  });
  const cloudInstances = new THREE.InstancedMesh(cloudGeo, cloudMat, cloudCount);
  const cloudSeeds = Array.from({ length: cloudCount }, (_, idx) => ({
    angle: (idx / cloudCount) * Math.PI * 2,
    radius: 6.5 + (idx % 5) * 2.1,
    y: 3.1 + (idx % 4) * 0.65,
    sx: 1.1 + (idx % 3) * 0.45,
    sy: 0.45 + (idx % 2) * 0.15,
    sz: 0.8 + (idx % 3) * 0.25,
    speed: 0.025 + (idx % 4) * 0.008,
  }));
  worldGroup.add(cloudInstances);

  // 5. "Meridian Astrolabe" — Intricate Kinetic 3-Axis Centerpiece
  const astrolabeGroup = new THREE.Group();
  const baseAstrolabeX = window.innerWidth >= 1024 ? 1.55 : 0;
  astrolabeGroup.position.set(baseAstrolabeX, 0.85, 0);
  worldGroup.add(astrolabeGroup);

  // 5a. Brushed Brass Core
  const coreGeo = new THREE.DodecahedronGeometry(0.68, 0);
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xc79a3e,
    roughness: 0.24,
    metalness: 0.78,
    flatShading: true,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  astrolabeGroup.add(coreMesh);

  // 5b. Frosted Glacier Glass Geodesic Shell
  const shellGeo = new THREE.IcosahedronGeometry(1.18, 1);
  const shellMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.12,
    metalness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
    transparent: true,
    opacity: 0.42,
    flatShading: true,
  });
  const shellMesh = new THREE.Mesh(shellGeo, shellMat);
  astrolabeGroup.add(shellMesh);

  const shellWireGeo = new THREE.IcosahedronGeometry(1.22, 1);
  const shellWireMat = new THREE.MeshBasicMaterial({
    color: 0x0284c7,
    wireframe: true,
    transparent: true,
    opacity: 0.28,
  });
  const shellWire = new THREE.Mesh(shellWireGeo, shellWireMat);
  astrolabeGroup.add(shellWire);

  // 5c. Three Nested Counter-Rotating Armillary Rings
  const ringBrass = new THREE.Mesh(
    new THREE.TorusGeometry(1.62, 0.024, 14, 120),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.25, metalness: 0.82 })
  );
  ringBrass.rotation.x = Math.PI * 0.35;
  astrolabeGroup.add(ringBrass);

  const ringCobalt = new THREE.Mesh(
    new THREE.TorusGeometry(1.94, 0.018, 12, 120),
    new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.3, metalness: 0.65 })
  );
  ringCobalt.rotation.y = Math.PI * 0.28;
  astrolabeGroup.add(ringCobalt);

  const ringPlatinum = new THREE.Mesh(
    new THREE.TorusGeometry(2.26, 0.014, 12, 120),
    new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.35, metalness: 0.7 })
  );
  ringPlatinum.rotation.x = -Math.PI * 0.22;
  ringPlatinum.rotation.z = Math.PI * 0.15;
  astrolabeGroup.add(ringPlatinum);

  // 5d. 36 Instanced Radial Brass Degree Ticks around Ring Brass
  const tickCount = 36;
  const tickGeo = new THREE.BoxGeometry(0.024, 0.11, 0.024);
  const tickMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    metalness: 0.8,
    roughness: 0.25,
  });
  const tickInstances = new THREE.InstancedMesh(tickGeo, tickMat, tickCount);
  for (let i = 0; i < tickCount; i++) {
    const theta = (i / tickCount) * Math.PI * 2;
    dummy.position.set(Math.cos(theta) * 1.62, Math.sin(theta) * 1.62, 0);
    dummy.rotation.set(0, 0, theta + Math.PI / 2);
    dummy.scale.set(1, i % 3 === 0 ? 1.55 : 0.85, 1);
    dummy.updateMatrix();
    tickInstances.setMatrixAt(i, dummy.matrix);
  }
  tickInstances.instanceMatrix.needsUpdate = true;
  ringBrass.add(tickInstances);

  // 6. Twelve Floating Editorial Folio Monoliths in Helix Gallery
  const folioCount = 12;
  const folioGroup = new THREE.Group();
  astrolabeGroup.add(folioGroup);

  const folioGeo = new THREE.BoxGeometry(0.42, 0.56, 0.028);
  const folioMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.32,
    metalness: 0.1,
  });
  const trimGeo = new THREE.BoxGeometry(0.32, 0.025, 0.036);
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.25,
    metalness: 0.75,
  });

  const folioItems: Array<{ mesh: THREE.Group; baseAngle: number; baseY: number; radius: number }> =
    [];
  for (let i = 0; i < folioCount; i++) {
    const holder = new THREE.Group();
    const plate = new THREE.Mesh(folioGeo, folioMat);
    const barTop = new THREE.Mesh(trimGeo, trimMat);
    barTop.position.y = 0.2;
    const barSub = new THREE.Mesh(trimGeo, trimMat);
    barSub.position.y = 0.11;
    barSub.scale.x = 0.65;
    holder.add(plate, barTop, barSub);

    const baseAngle = (i / folioCount) * Math.PI * 2;
    const radius = 2.65 + (i % 2) * 0.38;
    const baseY = ((i / (folioCount - 1)) - 0.5) * 1.5;

    holder.position.set(Math.cos(baseAngle) * radius, baseY, Math.sin(baseAngle) * radius);
    holder.lookAt(0, baseY, 0);
    folioGroup.add(holder);
    folioItems.push({ mesh: holder, baseAngle, baseY, radius });
  }

  // 7. Five Glowing Signal Arcs Connecting Mountain Beacons to Astrolabe
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.45,
    flatShading: true,
  });
  const beaconGeo = new THREE.OctahedronGeometry(0.22, 0);
  const arcUniforms: Array<{ uTime: { value: number } }> = [];

  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2 + 0.4;
    const dist = 7.4 + (i % 2) * 1.4;
    const bx = Math.cos(angle) * dist;
    const bz = Math.sin(angle) * dist;
    const by = terrainElevation(bx, bz) + 0.35;

    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.set(bx, by, bz);
    worldGroup.add(beacon);

    const start = new THREE.Vector3(bx, by, bz);
    const end = new THREE.Vector3(baseAstrolabeX, 0.85, 0);
    const mid = start.clone().lerp(end, 0.5);
    mid.y += 2.6 + (i % 2) * 0.8;

    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const tubeGeo = new THREE.TubeGeometry(curve, 44, 0.022, 8, false);
    const uniforms = {
      uTime: { value: 0 },
      uOffset: { value: i * 0.21 },
      uBaseColor: { value: new THREE.Color(0x94a3b8) },
      uPulseColor: { value: new THREE.Color(i % 2 === 0 ? 0xf59e0b : 0x0284c7) },
    };
    arcUniforms.push(uniforms);

    const tubeMat = new THREE.ShaderMaterial({
      vertexShader: ARC_VERTEX_SHADER,
      fragmentShader: ARC_FRAGMENT_SHADER,
      uniforms,
      transparent: true,
      depthWrite: false,
    });
    const arcMesh = new THREE.Mesh(tubeGeo, tubeMat);
    worldGroup.add(arcMesh);
  }

  // Smooth scrolling via Lenis + GSAP ScrollTrigger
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
    camY: 2.2,
    camZ: 8.6,
    targetX: baseAstrolabeX * 0.45,
    targetY: 0.55,
    targetZ: 0,
    astroX: baseAstrolabeX,
    astroY: 0.85,
    folioSpread: 1.0,
    worldRotY: 0,
  };

  const chapterWrapper = document.getElementById('scrolly-chapters');
  const timeline = gsap.timeline({
    scrollTrigger: chapterWrapper
      ? {
          trigger: chapterWrapper,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 1.15,
        }
      : undefined,
  });

  if (chapterWrapper) {
    timeline
      // Ch 1 -> Ch 2: Swoop low across turquoise water & beacons
      .to(scrollState, {
        camX: -1.8,
        camY: 0.95,
        camZ: 6.4,
        astroX: window.innerWidth >= 1024 ? -1.45 : 0,
        astroY: 0.95,
        targetX: window.innerWidth >= 1024 ? -0.6 : 0,
        targetY: 0.6,
        folioSpread: 1.15,
        worldRotY: Math.PI * 0.35,
        duration: 1,
        ease: 'none',
      })
      // Ch 2 -> Ch 3: Rise into the fanned Floating Folio Gallery
      .to(scrollState, {
        camX: 0.6,
        camY: 1.95,
        camZ: 5.05,
        astroX: 0,
        astroY: 1.05,
        targetX: 0,
        targetY: 0.9,
        folioSpread: 1.48,
        worldRotY: Math.PI * 0.82,
        duration: 1,
        ease: 'none',
      })
      // Ch 3 -> Ch 4: Serene panoramic horizon framing
      .to(scrollState, {
        camX: 0,
        camY: 2.55,
        camZ: 7.4,
        astroX: 0,
        astroY: 1.25,
        targetX: 0,
        targetY: 0.7,
        folioSpread: 1.12,
        worldRotY: Math.PI * 1.25,
        duration: 1,
        ease: 'none',
      });
  }

  const chapterIds = ['chapter-hero', 'chapter-pulse', 'chapter-featured', 'chapter-enter'];
  chapterIds.forEach((id, idx) => {
    const el = document.getElementById(id);
    if (!el) return;
    ScrollTrigger.create({
      trigger: el,
      start: 'top center',
      end: 'bottom center',
      onEnter: () => updateRail(idx),
      onEnterBack: () => updateRail(idx),
    });
  });
  updateRail(0);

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

  const revealTweens: gsap.core.Tween[] = [];
  if (!prefersReducedMotion) {
    document.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el) => {
      const tw = gsap.from(el, {
        y: 24,
        opacity: 0,
        duration: 0.7,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: el,
          start: 'top 85%',
          once: true,
        },
      });
      revealTweens.push(tw);
    });
  }

  let pointerX = 0;
  let pointerY = 0;
  const handlePointerMove = (e: PointerEvent) => {
    pointerX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 0.55;
    pointerY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 0.35;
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

    waterMat.uniforms.uTime.value = elapsed;
    arcUniforms.forEach((u) => {
      u.uTime.value = elapsed;
    });

    worldGroup.rotation.y += (scrollState.worldRotY - worldGroup.rotation.y) * 0.05;

    astrolabeGroup.position.x += (scrollState.astroX - astrolabeGroup.position.x) * 0.08;
    astrolabeGroup.position.y +=
      (scrollState.astroY + Math.sin(elapsed * 0.9) * 0.08 - astrolabeGroup.position.y) * 0.08;

    coreMesh.rotation.y = elapsed * 0.35;
    coreMesh.rotation.x = elapsed * 0.22;
    shellMesh.rotation.y = -elapsed * 0.16;
    shellWire.rotation.y = -elapsed * 0.16;

    ringBrass.rotation.z = elapsed * 0.28;
    ringCobalt.rotation.x = Math.PI * 0.22 + elapsed * 0.19;
    ringPlatinum.rotation.y = -elapsed * 0.15;

    // Gentle folio gallery breathing & spread
    folioItems.forEach((item, idx) => {
      const a = item.baseAngle + elapsed * 0.08;
      const r = item.radius * scrollState.folioSpread;
      item.mesh.position.set(
        Math.cos(a) * r,
        item.baseY + Math.sin(elapsed * 1.1 + idx) * 0.08,
        Math.sin(a) * r
      );
      item.mesh.lookAt(0, item.mesh.position.y, 0);
    });

    // Drifting low-poly sky clouds
    cloudSeeds.forEach((c, idx) => {
      const a = c.angle + elapsed * c.speed;
      dummy.position.set(Math.cos(a) * c.radius, c.y, Math.sin(a) * c.radius);
      dummy.rotation.set(0, -a, 0);
      dummy.scale.set(c.sx, c.sy, c.sz);
      dummy.updateMatrix();
      cloudInstances.setMatrixAt(idx, dummy.matrix);
    });
    cloudInstances.instanceMatrix.needsUpdate = true;

    camera.position.x += (scrollState.camX + pointerX * 0.45 - camera.position.x) * 0.07;
    camera.position.y += (scrollState.camY - pointerY * 0.25 - camera.position.y) * 0.07;
    camera.position.z += (scrollState.camZ - camera.position.z) * 0.07;
    camera.lookAt(scrollState.targetX, scrollState.targetY, scrollState.targetZ);

    renderer.render(scene, camera);
    rafId = requestAnimationFrame(animate);
  };

  rafId = requestAnimationFrame(animate);

  return {
    destroy: () => {
      cancelAnimationFrame(rafId);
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
