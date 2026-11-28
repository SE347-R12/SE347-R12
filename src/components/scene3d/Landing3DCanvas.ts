import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { navigate } from 'astro:transitions/client';
import { createEditorialGlobeTextures } from './globeTextures';
import { createLandmarkModel, resetSharedLandmarkCache, type LandmarkId } from './globeLandmarks';
import { WORLD_LANDMARKS_CATALOG, type WorldLandmarkItem } from './worldLandmarksCatalog';

gsap.registerPlugin(ScrollTrigger);

interface SceneStory {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  categoryLabel: string;
  source: string;
  publishedLabel: string;
  localCover: string;
  readingTime: number;
  isRecent: boolean;
  lat?: number;
  lon?: number;
  cityLabel?: string;
  landmarkId?: LandmarkId;
  landmarkName?: string;
}

interface SceneCleanupHandle {
  destroy: () => void;
}

let activeHandle: SceneCleanupHandle | null = null;
let lifecycleListenersBound = false;

const PAPER_HEX = 0xf3f0e8;
const VERMILION_HEX = 0xb83b24;
const BRASS_HEX = 0xb68d40;
const MUTED_RING_HEX = 0x8c877c;
const GLOBE_RADIUS = 2.02;
const GLOBE_CENTER_Y = 0.04;
const PRIMARY_SCALE = 0.7;
const WORLD_SCALE = 0.46;
const MIN_SURFACE_DIST = 0.56;
const MAX_SURFACE_DIST = 5.38;
const SIDE_VIEW_DIST = 0.82;
const MAX_TILT_RAD = 1.29; // ~74° near-ground horizon view
const SIDE_VIEW_TILT_RAD = 1.22; // 70° cinematic landmark side profile
const MAX_LAT_ROT = 1.32; // ~75.6° full-latitude centering

const getDefaultSurfaceDist = (aspect: number) => (aspect < 1.05 ? 4.48 : 3.73);

const ATMOSPHERE_VERTEX = `
  varying vec3 vNormalView;
  varying vec3 vViewDir;

  void main() {
    vNormalView = normalize(normalMatrix * normal);
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vViewDir = normalize(-mvPosition.xyz);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const ATMOSPHERE_FRAGMENT = `
  uniform vec3 uRimColor;
  varying vec3 vNormalView;
  varying vec3 vViewDir;

  void main() {
    float ndv = clamp(dot(normalize(vNormalView), normalize(vViewDir)), 0.0, 1.0);
    float rim = pow(1.0 - ndv, 2.8);
    float alpha = rim * 0.26;
    if (alpha < 0.005) discard;

    gl_FragColor = vec4(uRimColor, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const ARC_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ARC_FRAGMENT = `
  uniform float uTime;
  uniform float uOffset;
  uniform vec3 uBaseColor;
  uniform vec3 uPulseColor;
  varying vec2 vUv;

  void main() {
    float head = fract(uTime * 0.28 + uOffset);
    float d = abs(vUv.x - head);
    float wrapDist = min(d, 1.0 - d);
    float pulse = smoothstep(0.16, 0.0, wrapDist);

    vec3 linearCol = mix(uBaseColor, uPulseColor, pulse);
    float alpha = 0.26 + pulse * 0.74;

    gl_FragColor = vec4(linearCol, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const RADAR_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RADAR_FRAGMENT = `
  uniform float uTime;
  uniform float uPhase;
  uniform float uIntensity;
  uniform vec3 uAccentColor;
  varying vec2 vUv;

  void main() {
    float r = length(vUv - 0.5) * 2.0;
    float w1 = fract(uTime * 0.48 + uPhase);
    float ring1 = smoothstep(0.08, 0.0, abs(r - w1)) * (1.0 - w1);
    float w2 = fract(uTime * 0.48 + uPhase + 0.5);
    float ring2 = smoothstep(0.07, 0.0, abs(r - w2)) * (1.0 - w2) * 0.65;
    float alpha = (ring1 + ring2) * 0.8 * uIntensity;
    if (r > 1.0 || alpha < 0.01) discard;

    gl_FragColor = vec4(uAccentColor, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function latLonToVec3(latDeg: number, lonDeg: number, radius: number): THREE.Vector3 {
  const phi = (90 - latDeg) * (Math.PI / 180);
  const theta = (lonDeg + 180) * (Math.PI / 180);
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const y = radius * Math.cos(phi);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  return new THREE.Vector3(x, y, z);
}

function formatCoordTelemetry(lat: number, lon: number, city: string): string {
  const latStr = `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}`;
  const lonStr = `${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`;
  return `${latStr} · ${lonStr} · ${city}`;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    grad.addColorStop(0, 'rgba(18, 16, 14, 0.28)');
    grad.addColorStop(0.55, 'rgba(18, 16, 14, 0.09)');
    grad.addColorStop(1, 'rgba(18, 16, 14, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function parseSceneStories(): SceneStory[] {
  const scriptEl = document.getElementById('landing-3d-stories');
  if (scriptEl?.textContent) {
    try {
      const parsed = JSON.parse(scriptEl.textContent) as SceneStory[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.slice(0, 12);
      }
    } catch {
      // Fallback below
    }
  }
  return [
    {
      slug: 'astro-7-islands-architecture',
      title: 'AstraPress Interactive Global Edition',
      excerpt: 'Multi-source global dispatches updated in real time.',
      category: 'vietnam',
      categoryLabel: 'Vietnam',
      source: 'AstraPress',
      publishedLabel: 'Today',
      localCover: '/editorial-covers/fallback-news.svg',
      readingTime: 4,
      isRecent: true,
      lat: 21.03,
      lon: 105.85,
      cityLabel: 'HANOI',
      landmarkId: 'turtle-tower',
      landmarkName: 'Turtle Tower · Hoan Kiem',
    },
  ];
}

function shortestAngleTarget(currentY: number, targetY: number): number {
  let diff = (targetY - currentY) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return currentY + diff;
}

function disposeSceneResources(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  pmremGenerator: THREE.PMREMGenerator,
  envRT: THREE.WebGLRenderTarget,
  roomEnv: RoomEnvironment,
  textures: THREE.Texture[],
  disposeGlobeMaps: () => void
) {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();

  scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
      if (obj.geometry) geos.add(obj.geometry);
      const list = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of list) {
        if (mat) mats.add(mat);
      }
    }
  });

  geos.forEach((g) => g.dispose());
  mats.forEach((m) => m.dispose());
  resetSharedLandmarkCache();
  textures.forEach((tex) => tex.dispose());
  disposeGlobeMaps();
  envRT.dispose();
  roomEnv.dispose();
  pmremGenerator.dispose();
  renderer.dispose();
}

function mountLandingScene(): SceneCleanupHandle | null {
  const stageWrap = document.getElementById('globe-stage-wrap');
  const canvas = document.getElementById('landing-3d-canvas') as HTMLCanvasElement | null;
  if (!stageWrap || !canvas) return null;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fallbackBanner = document.getElementById('webgl-fallback-glow');

  const measureStage = () => {
    const rect = stageWrap.getBoundingClientRect();
    return {
      width: Math.max(260, Math.round(rect.width)),
      height: Math.max(260, Math.round(rect.height)),
    };
  };

  THREE.ColorManagement.enabled = true;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch {
    fallbackBanner?.classList.remove('hidden');
    return null;
  }

  const initialSize = measureStage();
  const initialAspect = initialSize.width / Math.max(1, initialSize.height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(initialSize.width, initialSize.height, false);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PAPER_HEX);
  scene.fog = new THREE.FogExp2(PAPER_HEX, 0.022);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.72;

  const hemiLight = new THREE.HemisphereLight(0xfffaf0, 0x9c8e7a, 0.82);
  scene.add(hemiLight);

  const studioKey = new THREE.DirectionalLight(0xfff5e4, 1.65);
  studioKey.position.set(6, 7, 8);
  scene.add(studioKey);

  const bronzeRim = new THREE.DirectionalLight(0xe5c898, 0.72);
  bronzeRim.position.set(-6, 3, -5);
  scene.add(bronzeRim);

  const camera = new THREE.PerspectiveCamera(42, initialAspect, 0.03, 80);
  let baseSurfaceDist = getDefaultSurfaceDist(initialAspect);
  let targetSurfaceDist = baseSurfaceDist;
  let currentSurfaceDist = baseSurfaceDist;
  let tiltTargetRad = 0;
  let currentTiltRad = 0;
  let autoTiltLinked = true;
  let orbitYawTarget = 0;
  let currentOrbitYaw = 0;
  const overviewLift = 0.36;
  const baseLookAt = new THREE.Vector3(0, GLOBE_CENTER_Y, GLOBE_RADIUS);
  camera.position.set(0, GLOBE_CENTER_Y + overviewLift, GLOBE_RADIUS + baseSurfaceDist);
  camera.lookAt(baseLookAt);

  const globeRoot = new THREE.Group();
  globeRoot.position.set(0, GLOBE_CENTER_Y, 0);
  scene.add(globeRoot);

  const globePivot = new THREE.Group();
  globeRoot.add(globePivot);

  // 1. Editorial Sculptural Sphere (Warm Obsidian + Smoked Bronze + Terracotta Stoneware)
  const globeMaps = createEditorialGlobeTextures();
  const sphereGeo = new THREE.SphereGeometry(GLOBE_RADIUS, 72, 72);
  const sphereMat = new THREE.MeshStandardMaterial({
    map: globeMaps.albedoMap,
    roughnessMap: globeMaps.roughnessMap,
    bumpMap: globeMaps.bumpMap,
    bumpScale: 0.055,
    roughness: 1.0,
    metalness: 0.06,
  });
  globePivot.add(new THREE.Mesh(sphereGeo, sphereMat));

  // 2. Warm Champagne-Gold Fresnel Atmospheric Rim
  const atmoGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.032, 48, 48);
  const atmoMat = new THREE.ShaderMaterial({
    vertexShader: ATMOSPHERE_VERTEX,
    fragmentShader: ATMOSPHERE_FRAGMENT,
    uniforms: {
      uRimColor: { value: new THREE.Color(0xdfc79a) },
    },
    transparent: true,
    depthWrite: false,
    toneMapped: true,
  });
  globeRoot.add(new THREE.Mesh(atmoGeo, atmoMat));

  // 3. Soft Studio Contact Shadow below the Sculptural Globe
  const createdTextures: THREE.Texture[] = [];
  const shadowTex = createContactShadowTexture();
  createdTextures.push(shadowTex);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  });
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = -2.32;
  globeRoot.add(shadowPlane);

  // 4. 12 Primary News Landmarks + 88 World Exploration Landmarks = 100 Interactive Monuments
  const stories = parseSceneStories();
  const sharedPrimaryHitGeo = new THREE.SphereGeometry(0.26, 8, 8);
  const sharedWorldHitGeo = new THREE.SphereGeometry(0.16, 8, 8);
  const sharedHitMat = new THREE.MeshBasicMaterial({ visible: false });
  const sharedRadarGeo = new THREE.PlaneGeometry(0.46, 0.46);
  const upVec = new THREE.Vector3(0, 1, 0);

  const primaryHitMeshes: THREE.Mesh[] = [];
  const worldHitMeshes: THREE.Mesh[] = [];
  const arcUniformsList: Array<{ uTime: { value: number } }> = [];

  interface PinEntry {
    index: number;
    story: SceneStory;
    surfacePos: THREE.Vector3;
    surfaceDir: THREE.Vector3;
    holder: THREE.Group;
    landmarkGroup: THREE.Group;
    ringMat: THREE.MeshStandardMaterial;
    tipHeight: number;
    radarUniforms: {
      uTime: { value: number };
      uPhase: { value: number };
      uIntensity: { value: number };
      uAccentColor: { value: THREE.Color };
    } | null;
  }

  interface WorldPinEntry {
    index: number;
    item: WorldLandmarkItem;
    surfaceDir: THREE.Vector3;
    holder: THREE.Group;
    landmarkGroup: THREE.Group;
    tipHeight: number;
  }

  const pinEntries: PinEntry[] = [];
  const worldEntries: WorldPinEntry[] = [];

  const hubStory = stories.find((s) => s.cityLabel === 'HANOI') ?? stories[0];
  const hubPos = latLonToVec3(hubStory?.lat ?? 21.03, hubStory?.lon ?? 105.85, GLOBE_RADIUS + 0.02);

  stories.forEach((story, idx) => {
    const lat = story.lat ?? 20;
    const lon = story.lon ?? idx * 30 - 150;
    const surfacePos = latLonToVec3(lat, lon, GLOBE_RADIUS);
    const surfaceDir = surfacePos.clone().normalize();

    const holder = new THREE.Group();
    holder.position.copy(surfacePos);
    holder.quaternion.setFromUnitVectors(upVec, surfaceDir);
    globePivot.add(holder);

    const model = createLandmarkModel(story.landmarkId ?? 'turtle-tower', true);
    const scaler = new THREE.Group();
    scaler.scale.setScalar(PRIMARY_SCALE);
    scaler.add(model.root);
    holder.add(scaler);

    const hitMesh = new THREE.Mesh(sharedPrimaryHitGeo, sharedHitMat);
    hitMesh.position.y = model.tipHeight * PRIMARY_SCALE * 0.55;
    hitMesh.userData.pinIndex = idx;
    holder.add(hitMesh);
    primaryHitMeshes.push(hitMesh);

    let radarUniforms: PinEntry['radarUniforms'] = null;
    if (story.isRecent || idx === 0) {
      radarUniforms = {
        uTime: { value: 0 },
        uPhase: { value: idx * 0.23 },
        uIntensity: { value: 0.9 },
        uAccentColor: { value: new THREE.Color(VERMILION_HEX) },
      };
      const radarMat = new THREE.ShaderMaterial({
        vertexShader: RADAR_VERTEX,
        fragmentShader: RADAR_FRAGMENT,
        uniforms: radarUniforms,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: true,
      });
      const radarMesh = new THREE.Mesh(sharedRadarGeo, radarMat);
      radarMesh.rotation.x = -Math.PI / 2;
      radarMesh.position.y = 0.022;
      holder.add(radarMesh);
    }

    if (idx < 8 && surfacePos.distanceTo(hubPos) > 0.75) {
      const mid = hubPos
        .clone()
        .lerp(surfacePos, 0.5)
        .normalize()
        .multiplyScalar(GLOBE_RADIUS + 0.56 + (idx % 2) * 0.2);
      const curve = new THREE.QuadraticBezierCurve3(hubPos, mid, surfacePos);
      const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.0085, 6, false);
      const arcU = {
        uTime: { value: 0 },
        uOffset: { value: idx * 0.17 },
        uBaseColor: { value: new THREE.Color(0xb68d40) },
        uPulseColor: { value: new THREE.Color(VERMILION_HEX) },
      };
      arcUniformsList.push(arcU);
      const arcMat = new THREE.ShaderMaterial({
        vertexShader: ARC_VERTEX,
        fragmentShader: ARC_FRAGMENT,
        uniforms: arcU,
        transparent: true,
        depthWrite: false,
        toneMapped: true,
      });
      globePivot.add(new THREE.Mesh(tubeGeo, arcMat));
    }

    pinEntries.push({
      index: idx,
      story,
      surfacePos,
      surfaceDir,
      holder,
      landmarkGroup: model.root,
      ringMat: model.ringMat,
      tipHeight: model.tipHeight * PRIMARY_SCALE,
      radarUniforms,
    });
  });

  // Mount 88 curated World Exploration Landmarks
  WORLD_LANDMARKS_CATALOG.forEach((item) => {
    const surfacePos = latLonToVec3(item.lat, item.lon, GLOBE_RADIUS);
    if (pinEntries.some((p) => p.surfacePos.distanceTo(surfacePos) < 0.075)) {
      return;
    }
    const surfaceDir = surfacePos.clone().normalize();
    const holder = new THREE.Group();
    holder.position.copy(surfacePos);
    holder.quaternion.setFromUnitVectors(upVec, surfaceDir);
    globePivot.add(holder);

    const model = createLandmarkModel(item.landmarkId, false);
    const scaler = new THREE.Group();
    scaler.scale.setScalar(WORLD_SCALE);
    scaler.add(model.root);
    holder.add(scaler);

    const wIdx = worldEntries.length;
    const hitMesh = new THREE.Mesh(sharedWorldHitGeo, sharedHitMat);
    hitMesh.position.y = model.tipHeight * WORLD_SCALE * 0.55;
    hitMesh.userData.worldLandmarkIndex = wIdx;
    holder.add(hitMesh);
    worldHitMeshes.push(hitMesh);

    worldEntries.push({
      index: wIdx,
      item,
      surfaceDir,
      holder,
      landmarkGroup: model.root,
      tipHeight: model.tipHeight * WORLD_SCALE,
    });
  });

  const allHitMeshes: THREE.Mesh[] = [...primaryHitMeshes, ...worldHitMeshes];

  // Initial orientation facing lead landmark at full latitude alignment
  const firstDir = pinEntries[0]?.surfaceDir || new THREE.Vector3(0, 0, 1);
  const rotState = {
    x: THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(firstDir.y, -1, 1)), -MAX_LAT_ROT, MAX_LAT_ROT),
    y: -Math.atan2(firstDir.x, firstDir.z),
  };
  globePivot.rotation.set(rotState.x, rotState.y, 0);

  // UI & Inspector References
  const dockIndexEl = document.getElementById('dock-index');
  const dockLocationEl = document.getElementById('dock-location');
  const dockCatEl = document.getElementById('dock-category');
  const dockDateEl = document.getElementById('dock-date');
  const dockLandmarkEl = document.getElementById('dock-landmark');
  const dockImgEl = document.getElementById('dock-image') as HTMLImageElement | null;
  const dockTitleEl = document.getElementById('dock-title');
  const dockExcerptEl = document.getElementById('dock-excerpt');
  const dockSourceEl = document.getElementById('dock-source');
  const dockTimeEl = document.getElementById('dock-reading-time');
  const dockLinkEl = document.getElementById('dock-link') as HTMLAnchorElement | null;
  const hudCoordsEl = document.getElementById('hud-coords');

  const calloutEl = document.getElementById('globe-pin-callout');
  const calloutCityEl = document.getElementById('callout-city');
  const calloutLandmarkEl = document.getElementById('callout-landmark');
  const calloutHintEl = document.getElementById('callout-hint');

  const autoRotateBtn = document.getElementById('globe-autorotate-btn') as HTMLButtonElement | null;
  const resetBtn = document.getElementById('globe-reset-btn') as HTMLButtonElement | null;
  const zoomOutBtn = document.getElementById('globe-zoom-out') as HTMLButtonElement | null;
  const zoomInBtn = document.getElementById('globe-zoom-in') as HTMLButtonElement | null;
  const zoomLevelEl = document.getElementById('globe-zoom-level');
  const tiltDownBtn = document.getElementById('globe-tilt-down') as HTMLButtonElement | null;
  const tiltUpBtn = document.getElementById('globe-tilt-up') as HTMLButtonElement | null;
  const tiltLevelEl = document.getElementById('globe-tilt-level');
  const sideViewBtn = document.getElementById('globe-side-btn') as HTMLButtonElement | null;
  const pinSelectButtons = document.querySelectorAll<HTMLButtonElement>('[data-pin-select]');

  let activeCategory = 'all';
  let visiblePins: PinEntry[] = [...pinEntries];
  let activePinRank = 0;
  let hoveredPinIndex: number | null = null;
  let hoveredWorldIndex: number | null = null;
  let focusedWorldIndex: number | null = null;
  let activeTipHeight = pinEntries[0]?.tipHeight ?? 0.22;
  let autoRotateEnabled = !prefersReducedMotion;
  let isFlying = false;
  let lastFocusClock = performance.now();
  let lastCalloutKey = '';

  const computeAutoTilt = (dist: number) => {
    const closeFactor = THREE.MathUtils.clamp(
      (baseSurfaceDist - dist) / Math.max(0.5, baseSurfaceDist - MIN_SURFACE_DIST),
      0,
      1
    );
    return THREE.MathUtils.smoothstep(closeFactor, 0.06, 0.88) * SIDE_VIEW_TILT_RAD;
  };

  const isSideViewActive = () => tiltTargetRad >= 0.72 && targetSurfaceDist <= 1.55;

  const updateCameraHudReadouts = () => {
    if (zoomLevelEl) {
      const factor = THREE.MathUtils.clamp(
        baseSurfaceDist / Math.max(MIN_SURFACE_DIST, targetSurfaceDist),
        0.7,
        7.0
      );
      zoomLevelEl.textContent = `${factor.toFixed(1)}×`;
    }
    if (tiltLevelEl) {
      tiltLevelEl.textContent = `${Math.round(THREE.MathUtils.radToDeg(tiltTargetRad))}°`;
    }
    if (sideViewBtn) {
      const active = isSideViewActive();
      sideViewBtn.textContent = active ? 'Full Globe' : 'Side View';
      sideViewBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
      sideViewBtn.classList.toggle('bg-[#121212]', active);
      sideViewBtn.classList.toggle('text-[#F3F0E8]', active);
      sideViewBtn.classList.toggle('bg-[#FAF8F3]/95', !active);
      sideViewBtn.classList.toggle('text-[#121212]', !active);
    }
  };
  updateCameraHudReadouts();

  const setZoomDistance = (nextDist: number) => {
    targetSurfaceDist = THREE.MathUtils.clamp(nextDist, MIN_SURFACE_DIST, MAX_SURFACE_DIST);
    lastFocusClock = performance.now();
    if (targetSurfaceDist >= baseSurfaceDist - 0.14) {
      autoTiltLinked = true;
      orbitYawTarget = shortestAngleTarget(orbitYawTarget, 0);
    }
    if (autoTiltLinked) {
      tiltTargetRad = computeAutoTilt(targetSurfaceDist);
    }
    updateCameraHudReadouts();
  };

  const setManualTilt = (nextTiltRad: number) => {
    autoTiltLinked = false;
    tiltTargetRad = THREE.MathUtils.clamp(nextTiltRad, 0, MAX_TILT_RAD);
    if (tiltTargetRad > 0.45 && targetSurfaceDist > 1.75) {
      targetSurfaceDist = Math.min(targetSurfaceDist, 1.35);
    }
    lastFocusClock = performance.now();
    updateCameraHudReadouts();
  };

  const updatePinListUI = () => {
    const activeGlobalIdx = visiblePins[activePinRank]?.index ?? 0;
    const visibleSet = new Set(visiblePins.map((p) => p.index));

    pinSelectButtons.forEach((btn) => {
      const idx = Number(btn.dataset.pinSelect);
      const isSelected = focusedWorldIndex === null && idx === activeGlobalIdx;
      const inCat = visibleSet.has(idx);

      btn.classList.toggle('bg-[#121212]', isSelected);
      btn.classList.toggle('text-[#F3F0E8]', isSelected);
      btn.classList.toggle('border-[#121212]', isSelected);

      btn.classList.toggle('bg-[#F3F0E8]', !isSelected);
      btn.classList.toggle('text-[#121212]', !isSelected);
      btn.classList.toggle('border-[#121212]/20', !isSelected);

      btn.classList.toggle('opacity-45', !inCat && !isSelected);
    });
  };

  const updateDock = (entry: PinEntry, rank: number, total: number) => {
    if (dockIndexEl) {
      dockIndexEl.textContent = `${String(rank + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
    }
    if (dockLocationEl) dockLocationEl.textContent = entry.story.cityLabel || 'GLOBAL';
    if (dockCatEl) dockCatEl.textContent = entry.story.categoryLabel;
    if (dockDateEl) dockDateEl.textContent = entry.story.publishedLabel;
    if (dockLandmarkEl) dockLandmarkEl.textContent = entry.story.landmarkName || '3D Landmark';
    if (dockImgEl && entry.story.localCover) {
      dockImgEl.src = entry.story.localCover;
      dockImgEl.alt = entry.story.title;
    }
    if (dockTitleEl) dockTitleEl.textContent = entry.story.title;
    if (dockExcerptEl) dockExcerptEl.textContent = entry.story.excerpt;
    if (dockSourceEl) dockSourceEl.textContent = entry.story.source;
    if (dockTimeEl) dockTimeEl.textContent = `${entry.story.readingTime} min read`;
    if (dockLinkEl) dockLinkEl.href = `/article/${entry.story.slug}`;
    if (hudCoordsEl) {
      hudCoordsEl.textContent = formatCoordTelemetry(
        entry.story.lat ?? 20,
        entry.story.lon ?? 0,
        entry.story.cityLabel || 'GLOBAL'
      );
    }
    updatePinListUI();
  };

  const refreshPinHighlights = () => {
    const activeGlobalIndex = visiblePins[activePinRank]?.index ?? 0;
    const visibleSet = new Set(visiblePins.map((p) => p.index));

    pinEntries.forEach((p) => {
      const inCat = visibleSet.has(p.index);
      const isFocused = focusedWorldIndex === null && p.index === activeGlobalIndex;
      const isHovered = p.index === hoveredPinIndex;

      const targetScale = isHovered ? 1.24 : isFocused ? 1.18 : inCat ? 1.0 : 0.55;
      gsap.to(p.landmarkGroup.scale, {
        x: targetScale,
        y: targetScale,
        z: targetScale,
        duration: 0.32,
        ease: 'power2.out',
        overwrite: 'auto',
      });

      p.ringMat.color.setHex(
        isFocused || isHovered ? VERMILION_HEX : inCat ? BRASS_HEX : MUTED_RING_HEX
      );
      if (p.radarUniforms) {
        p.radarUniforms.uIntensity.value = isFocused ? 1.15 : inCat ? 0.7 : 0.1;
      }
    });

    worldEntries.forEach((w) => {
      const isHov = w.index === hoveredWorldIndex;
      const isFoc = w.index === focusedWorldIndex;
      const targetScale = isHov ? 1.28 : isFoc ? 1.22 : 1.0;
      if (Math.abs(w.landmarkGroup.scale.x - targetScale) > 0.01) {
        gsap.to(w.landmarkGroup.scale, {
          x: targetScale,
          y: targetScale,
          z: targetScale,
          duration: 0.25,
          ease: 'power2.out',
          overwrite: 'auto',
        });
      }
    });
  };

  const rotateToDirection = (d: THREE.Vector3) => {
    const desiredY = shortestAngleTarget(rotState.y, -Math.atan2(d.x, d.z));
    const desiredX = THREE.MathUtils.clamp(
      Math.asin(THREE.MathUtils.clamp(d.y, -1, 1)),
      -MAX_LAT_ROT,
      MAX_LAT_ROT
    );
    gsap.to(rotState, {
      x: desiredX,
      y: desiredY,
      duration: 0.78,
      ease: 'power3.out',
      overwrite: 'auto',
    });
  };

  const enterSideView = () => {
    autoTiltLinked = true;
    targetSurfaceDist = SIDE_VIEW_DIST;
    tiltTargetRad = SIDE_VIEW_TILT_RAD;
    lastFocusClock = performance.now();
    const targetDir =
      focusedWorldIndex !== null
        ? worldEntries[focusedWorldIndex]?.surfaceDir
        : visiblePins[activePinRank]?.surfaceDir;
    if (targetDir) rotateToDirection(targetDir);
    updateCameraHudReadouts();
  };

  const exitSideView = () => {
    autoTiltLinked = true;
    targetSurfaceDist = baseSurfaceDist;
    tiltTargetRad = 0;
    orbitYawTarget = shortestAngleTarget(orbitYawTarget, 0);
    lastFocusClock = performance.now();
    updateCameraHudReadouts();
  };

  const focusPinByRank = (rank: number, animateSpin = true) => {
    if (visiblePins.length === 0) return;
    focusedWorldIndex = null;
    lastFocusClock = performance.now();
    activePinRank = ((rank % visiblePins.length) + visiblePins.length) % visiblePins.length;
    const targetEntry = visiblePins[activePinRank];
    activeTipHeight = targetEntry.tipHeight;
    updateDock(targetEntry, activePinRank, visiblePins.length);
    refreshPinHighlights();

    if (animateSpin) {
      rotateToDirection(targetEntry.surfaceDir);
    }
  };

  const focusWorldLandmark = (wIdx: number) => {
    const wEntry = worldEntries[wIdx];
    if (!wEntry) return;
    focusedWorldIndex = wIdx;
    activeTipHeight = wEntry.tipHeight;
    lastFocusClock = performance.now() + 1000;
    if (hudCoordsEl) {
      hudCoordsEl.textContent = formatCoordTelemetry(
        wEntry.item.lat,
        wEntry.item.lon,
        wEntry.item.city
      );
    }
    updatePinListUI();
    refreshPinHighlights();
    rotateToDirection(wEntry.surfaceDir);
  };

  const syncFilterButtons = (catSlug: string) => {
    document.querySelectorAll<HTMLButtonElement>('[data-gallery-filter]').forEach((btn) => {
      const selected = btn.dataset.galleryFilter === catSlug;
      btn.classList.toggle('bg-[#121212]', selected);
      btn.classList.toggle('text-[#F3F0E8]', selected);
      btn.classList.toggle('border-[#121212]', selected);
      btn.classList.toggle('bg-[#FAF8F3]/92', !selected);
      btn.classList.toggle('text-[#52504A]', !selected);
      btn.classList.toggle('border-[#121212]/25', !selected);
    });

    document.querySelectorAll<HTMLElement>('[data-spotlight-card]').forEach((card) => {
      const match = catSlug === 'all' || card.dataset.category === catSlug;
      card.classList.toggle('hidden', !match);
    });
  };

  const applyCategoryFilter = (catSlug: string, shouldFocus = true) => {
    activeCategory = catSlug;
    focusedWorldIndex = null;
    visiblePins =
      catSlug === 'all'
        ? [...pinEntries]
        : pinEntries.filter((p) => p.story.category === catSlug);
    if (visiblePins.length === 0) {
      visiblePins = [...pinEntries];
    }

    syncFilterButtons(catSlug);
    if (shouldFocus) {
      focusPinByRank(0, true);
    } else {
      updatePinListUI();
      refreshPinHighlights();
    }
  };

  const syncAutoRotateLabel = () => {
    if (!autoRotateBtn) return;
    autoRotateBtn.textContent = autoRotateEnabled ? 'Auto-Spin: On' : 'Auto-Spin: Off';
    autoRotateBtn.setAttribute('aria-pressed', autoRotateEnabled ? 'true' : 'false');
  };
  syncAutoRotateLabel();

  const onToggleAutoRotate = () => {
    autoRotateEnabled = !autoRotateEnabled;
    syncAutoRotateLabel();
  };
  autoRotateBtn?.addEventListener('click', onToggleAutoRotate);

  const onResetStage = () => {
    autoRotateEnabled = !prefersReducedMotion;
    syncAutoRotateLabel();
    exitSideView();
    applyCategoryFilter('all', true);
  };
  resetBtn?.addEventListener('click', onResetStage);

  const onZoomIn = () => setZoomDistance(targetSurfaceDist * 0.74);
  const onZoomOut = () => setZoomDistance(targetSurfaceDist / 0.74);
  const onTiltUp = () => setManualTilt(tiltTargetRad + 0.26);
  const onTiltDown = () => setManualTilt(tiltTargetRad - 0.26);
  const onToggleSideView = () => {
    if (isSideViewActive()) {
      exitSideView();
    } else {
      enterSideView();
    }
  };
  zoomInBtn?.addEventListener('click', onZoomIn);
  zoomOutBtn?.addEventListener('click', onZoomOut);
  tiltUpBtn?.addEventListener('click', onTiltUp);
  tiltDownBtn?.addEventListener('click', onTiltDown);
  sideViewBtn?.addEventListener('click', onToggleSideView);

  const filterButtons = document.querySelectorAll<HTMLButtonElement>('[data-gallery-filter]');
  const filterHandlers: Array<{ btn: HTMLButtonElement; fn: () => void }> = [];
  filterButtons.forEach((btn) => {
    const fn = () => applyCategoryFilter(btn.dataset.galleryFilter || 'all', true);
    btn.addEventListener('click', fn);
    filterHandlers.push({ btn, fn });
  });

  const pinSelectHandlers: Array<{ btn: HTMLButtonElement; fn: () => void }> = [];
  pinSelectButtons.forEach((btn) => {
    const fn = () => {
      const targetIdx = Number(btn.dataset.pinSelect);
      let rank = visiblePins.findIndex((p) => p.index === targetIdx);
      if (rank === -1) {
        applyCategoryFilter('all', false);
        rank = visiblePins.findIndex((p) => p.index === targetIdx);
      }
      if (rank !== -1) {
        focusPinByRank(rank, true);
      }
    };
    btn.addEventListener('click', fn);
    pinSelectHandlers.push({ btn, fn });
  });

  const prevBtn = document.getElementById('gallery-prev');
  const nextBtn = document.getElementById('gallery-next');
  const onPrev = () => focusPinByRank(activePinRank - 1, true);
  const onNext = () => focusPinByRank(activePinRank + 1, true);
  prevBtn?.addEventListener('click', onPrev);
  nextBtn?.addEventListener('click', onNext);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.key === 'ArrowLeft') focusPinByRank(activePinRank - 1, true);
    if (e.key === 'ArrowRight') focusPinByRank(activePinRank + 1, true);
    if (e.key === '=' || e.key === '+') setZoomDistance(targetSurfaceDist * 0.78);
    if (e.key === '-' || e.key === '_') setZoomDistance(targetSurfaceDist / 0.78);
    if (e.key === 't' || e.key === 'T') onToggleSideView();
    if (e.key === 'q' || e.key === 'Q') {
      orbitYawTarget -= 0.45;
      lastFocusClock = performance.now();
    }
    if (e.key === 'e' || e.key === 'E') {
      orbitYawTarget += 0.45;
      lastFocusClock = performance.now();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  const revealTweens: gsap.core.Tween[] = [];
  if (!prefersReducedMotion) {
    document.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el) => {
      const tw = gsap.from(el, {
        y: 18,
        opacity: 0,
        duration: 0.6,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: el,
          start: 'top 88%',
          once: true,
        },
      });
      revealTweens.push(tw);
    });
  }

  // Container-Scoped Pointer Interaction: Drag 360°, Pinch/Wheel/DoubleClick Zoom, Landmark Raycasting
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2(99, 99);
  const touchPointers = new Map<number, { x: number; y: number }>();
  let lastPinchDist: number | null = null;

  let pointerInsideStage = false;
  let parallaxTargetX = 0;
  let parallaxTargetY = 0;
  let smoothParallaxX = 0;
  let smoothParallaxY = 0;

  let isDragging = false;
  let isTilting = false;
  let dragLastX = 0;
  let dragLastY = 0;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragMoved = 0;
  let inertiaVelX = 0;
  let inertiaVelY = 0;
  let lastHoverClock = 0;

  const flightState = {
    camX: 0,
    camY: 0,
    camZ: 0,
    targetX: 0,
    targetY: 0,
    targetZ: 0,
  };

  const isUiTarget = (target: EventTarget | null) =>
    target instanceof Element &&
    Boolean(target.closest('[data-ui-panel], a, button, input, select'));

  const getStageNdc = (clientX: number, clientY: number) => {
    const rect = stageWrap.getBoundingClientRect();
    return new THREE.Vector2(
      ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
      -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1
    );
  };

  const getTouchDistance = () => {
    const pts = Array.from(touchPointers.values());
    if (pts.length < 2) return 0;
    return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
  };

  const preventContextMenu = (e: MouseEvent) => e.preventDefault();

  const handlePointerDown = (e: PointerEvent) => {
    if (isFlying || isUiTarget(e.target)) return;

    if (e.pointerType === 'touch') {
      touchPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touchPointers.size === 2) {
        isDragging = false;
        isTilting = false;
        lastPinchDist = getTouchDistance();
        return;
      }
    }

    if (e.button === 2 || (e.button === 0 && e.shiftKey)) {
      isTilting = true;
      isDragging = false;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      dragLastX = e.clientX;
      dragLastY = e.clientY;
      dragMoved = 0;
      canvas.style.cursor = 'move';
      return;
    }

    if (e.button !== 0 && e.pointerType !== 'touch') return;
    isDragging = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    dragLastX = e.clientX;
    dragLastY = e.clientY;
    dragMoved = 0;
    inertiaVelX = 0;
    inertiaVelY = 0;
    gsap.killTweensOf(rotState);
    canvas.style.cursor = 'grabbing';
  };

  const handlePointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch' && touchPointers.has(e.pointerId)) {
      touchPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touchPointers.size === 2) {
        const nextDist = getTouchDistance();
        if (lastPinchDist !== null && nextDist > 0) {
          setZoomDistance(targetSurfaceDist - (nextDist - lastPinchDist) * 0.008);
        }
        lastPinchDist = nextDist;
        return;
      }
    }

    const rect = stageWrap.getBoundingClientRect();
    const insideRect =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom;

    if (insideRect) {
      const ndc = getStageNdc(e.clientX, e.clientY);
      parallaxTargetX = ndc.x;
      parallaxTargetY = ndc.y;
      pointerNdc.copy(ndc);
    }

    if (isTilting) {
      const dx = e.clientX - dragLastX;
      const dy = e.clientY - dragLastY;
      dragLastX = e.clientX;
      dragLastY = e.clientY;
      dragMoved = Math.max(dragMoved, Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY));

      orbitYawTarget -= dx * 0.008;
      setManualTilt(tiltTargetRad - dy * 0.0065);
      return;
    }

    if (isDragging) {
      const dx = e.clientX - dragLastX;
      const dy = e.clientY - dragLastY;
      dragLastX = e.clientX;
      dragLastY = e.clientY;
      dragMoved = Math.max(dragMoved, Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY));

      const zoomDragScale = THREE.MathUtils.clamp(
        currentSurfaceDist / Math.max(0.5, baseSurfaceDist),
        0.14,
        1.3
      );

      const cosA = Math.cos(currentOrbitYaw);
      const sinA = Math.sin(currentOrbitYaw);
      const dLon = dx * cosA + dy * sinA;
      const dLat = -dx * sinA + dy * cosA;

      rotState.y += dLon * 0.0062 * zoomDragScale;
      rotState.x = THREE.MathUtils.clamp(rotState.x + dLat * 0.0052 * zoomDragScale, -MAX_LAT_ROT, MAX_LAT_ROT);
      inertiaVelY = dLon * 0.0062 * zoomDragScale;
      inertiaVelX = dLat * 0.0052 * zoomDragScale;
      return;
    }

    if (!insideRect || isUiTarget(e.target) || isFlying) {
      pointerInsideStage = false;
      if (hoveredPinIndex !== null || hoveredWorldIndex !== null) {
        hoveredPinIndex = null;
        hoveredWorldIndex = null;
        canvas.style.cursor = 'grab';
        refreshPinHighlights();
      }
      return;
    }

    pointerInsideStage = true;
  };

  const handlePointerUp = (e: PointerEvent) => {
    if (e.pointerType === 'touch') {
      touchPointers.delete(e.pointerId);
      if (touchPointers.size < 2) lastPinchDist = null;
    }
    if (!isDragging && !isTilting) return;
    isDragging = false;
    isTilting = false;
    lastFocusClock = performance.now();
    canvas.style.cursor =
      hoveredPinIndex !== null || hoveredWorldIndex !== null ? 'pointer' : 'grab';
  };

  const handleWheel = (e: WheelEvent) => {
    if (isFlying) return;
    const isPinch = e.ctrlKey;
    if (!isPinch && e.deltaY > 0 && targetSurfaceDist >= baseSurfaceDist - 0.05) {
      return; // Allow natural downward page scroll when at default 1.0x framing
    }
    e.preventDefault();
    const factor = Math.exp(e.deltaY * (isPinch ? 0.0055 : 0.0014));
    setZoomDistance(targetSurfaceDist * factor);
  };

  const handleDblClick = (e: MouseEvent) => {
    if (isFlying || isUiTarget(e.target) || dragMoved > 8) return;
    if (targetSurfaceDist > 1.55) {
      enterSideView();
    } else {
      exitSideView();
    }
  };

  const handleClick = (e: MouseEvent) => {
    if (isFlying || isUiTarget(e.target) || dragMoved > 8) return;

    const clickNdc = getStageNdc(e.clientX, e.clientY);
    raycaster.setFromCamera(clickNdc, camera);
    const hits = raycaster.intersectObjects(allHitMeshes, false);
    if (hits.length === 0) return;

    const hitData = hits[0].object.userData;
    if (typeof hitData.pinIndex === 'number') {
      const hitGlobalIdx = hitData.pinIndex;
      let rankInVisible = visiblePins.findIndex((p) => p.index === hitGlobalIdx);
      if (rankInVisible === -1) {
        applyCategoryFilter('all', false);
        rankInVisible = visiblePins.findIndex((p) => p.index === hitGlobalIdx);
      }
      if (rankInVisible === -1) return;

      const chosen = visiblePins[rankInVisible];
      if (focusedWorldIndex !== null || rankInVisible !== activePinRank) {
        focusPinByRank(rankInVisible, true);
        return;
      }

      isFlying = true;
      canvas.style.cursor = 'wait';
      calloutEl?.classList.add('hidden');

      const tipWorld = new THREE.Vector3(0, chosen.tipHeight, 0);
      chosen.holder.localToWorld(tipWorld);
      const globeWorld = new THREE.Vector3();
      globeRoot.getWorldPosition(globeWorld);
      const outward = tipWorld.clone().sub(globeWorld).normalize();
      const fromCam = camera.position.clone().sub(tipWorld);
      const flyDir =
        fromCam.lengthSq() > 0.01
          ? outward.clone().multiplyScalar(0.55).addScaledVector(fromCam.normalize(), 0.75).normalize()
          : outward;
      const destCam = tipWorld.clone().addScaledVector(flyDir, 1.05);

      flightState.camX = camera.position.x;
      flightState.camY = camera.position.y;
      flightState.camZ = camera.position.z;
      flightState.targetX = lookAtCurrent.x;
      flightState.targetY = lookAtCurrent.y;
      flightState.targetZ = lookAtCurrent.z;

      gsap.to(flightState, {
        camX: destCam.x,
        camY: destCam.y,
        camZ: destCam.z,
        targetX: tipWorld.x,
        targetY: tipWorld.y,
        targetZ: tipWorld.z,
        duration: 0.65,
        ease: 'power3.inOut',
        onComplete: () => {
          const destUrl = `/article/${chosen.story.slug}`;
          try {
            void navigate(destUrl);
          } catch {
            window.location.href = destUrl;
          }
        },
      });
      return;
    }

    if (typeof hitData.worldLandmarkIndex === 'number') {
      const wIdx = hitData.worldLandmarkIndex;
      if (focusedWorldIndex === wIdx && !isSideViewActive()) {
        enterSideView();
      } else {
        focusWorldLandmark(wIdx);
      }
    }
  };

  canvas.addEventListener('contextmenu', preventContextMenu);
  canvas.addEventListener('pointerdown', handlePointerDown);
  canvas.addEventListener('click', handleClick);
  canvas.addEventListener('dblclick', handleDblClick);
  canvas.addEventListener('wheel', handleWheel, { passive: false });
  window.addEventListener('pointermove', handlePointerMove, { passive: true });
  window.addEventListener('pointerup', handlePointerUp);
  window.addEventListener('pointercancel', handlePointerUp);

  const syncRendererSize = () => {
    const { width, height } = measureStage();
    const aspect = width / Math.max(1, height);
    const prevBase = baseSurfaceDist;
    baseSurfaceDist = getDefaultSurfaceDist(aspect);
    if (Math.abs(targetSurfaceDist - prevBase) < 0.08) {
      targetSurfaceDist = baseSurfaceDist;
    }
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    updateCameraHudReadouts();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
  };

  const resizeObserver = new ResizeObserver(() => {
    syncRendererSize();
  });
  resizeObserver.observe(stageWrap);

  let rafId = 0;
  let elapsed = 0;
  let lastNow = performance.now();
  let currentLookHeight = 0;
  const lookAtCurrent = baseLookAt.clone();
  const tipWorldVec = new THREE.Vector3();
  const globeWorldVec = new THREE.Vector3();
  const projVec = new THREE.Vector3();
  const camDirVec = new THREE.Vector3();

  focusPinByRank(0, false);

  const animate = (now: number) => {
    const dt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;
    elapsed += prefersReducedMotion ? dt * 0.25 : dt;

    smoothParallaxX = THREE.MathUtils.lerp(smoothParallaxX, parallaxTargetX, 0.06);
    smoothParallaxY = THREE.MathUtils.lerp(smoothParallaxY, parallaxTargetY, 0.06);

    if (!isDragging && !isTilting && !isFlying) {
      if (Math.abs(inertiaVelY) > 0.0005 || Math.abs(inertiaVelX) > 0.0005) {
        rotState.y += inertiaVelY;
        rotState.x = THREE.MathUtils.clamp(rotState.x + inertiaVelX, -MAX_LAT_ROT, MAX_LAT_ROT);
        inertiaVelY *= 0.92;
        inertiaVelX *= 0.92;
      } else if (
        autoRotateEnabled &&
        hoveredPinIndex === null &&
        hoveredWorldIndex === null &&
        now - lastHoverClock > 1200 &&
        now - lastFocusClock > 3500
      ) {
        if (currentSurfaceDist < 1.35 && currentTiltRad > 0.65) {
          orbitYawTarget += dt * 0.14;
        } else if (
          currentSurfaceDist >= baseSurfaceDist - 0.35 &&
          currentTiltRad < 0.25 &&
          activeCategory === 'all'
        ) {
          rotState.y += dt * 0.032;
        }
      }
    }

    globePivot.rotation.x = THREE.MathUtils.lerp(globePivot.rotation.x, rotState.x, 0.14);
    globePivot.rotation.y = THREE.MathUtils.lerp(globePivot.rotation.y, rotState.y, 0.14);

    if (pointerInsideStage && !isDragging && !isTilting && !isFlying) {
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(allHitMeshes, false);

      if (hits.length > 0) {
        lastHoverClock = now;
        canvas.style.cursor = 'pointer';
        const data = hits[0].object.userData;

        if (typeof data.pinIndex === 'number') {
          const hitIdx = data.pinIndex;
          if (hoveredPinIndex !== hitIdx || hoveredWorldIndex !== null) {
            hoveredPinIndex = hitIdx;
            hoveredWorldIndex = null;
            focusedWorldIndex = null;
            const rankInVis = visiblePins.findIndex((p) => p.index === hitIdx);
            if (rankInVis !== -1) {
              activePinRank = rankInVis;
              updateDock(visiblePins[rankInVis], rankInVis, visiblePins.length);
            }
            refreshPinHighlights();
          }
        } else if (typeof data.worldLandmarkIndex === 'number') {
          const wIdx = data.worldLandmarkIndex;
          if (hoveredWorldIndex !== wIdx || hoveredPinIndex !== null) {
            hoveredWorldIndex = wIdx;
            hoveredPinIndex = null;
            refreshPinHighlights();
          }
        }
      } else if (hoveredPinIndex !== null || hoveredWorldIndex !== null) {
        hoveredPinIndex = null;
        hoveredWorldIndex = null;
        canvas.style.cursor = 'grab';
        refreshPinHighlights();
      } else {
        canvas.style.cursor = 'grab';
      }
    }

    arcUniformsList.forEach((arcU) => {
      arcU.uTime.value = elapsed;
    });
    pinEntries.forEach((p) => {
      if (p.radarUniforms) p.radarUniforms.uTime.value = elapsed;
    });

    if (isFlying) {
      camera.position.set(flightState.camX, flightState.camY, flightState.camZ);
      lookAtCurrent.set(flightState.targetX, flightState.targetY, flightState.targetZ);
      camera.lookAt(lookAtCurrent);
    } else {
      currentSurfaceDist = THREE.MathUtils.lerp(currentSurfaceDist, targetSurfaceDist, 0.11);
      currentTiltRad = THREE.MathUtils.lerp(currentTiltRad, tiltTargetRad, 0.11);
      currentOrbitYaw = THREE.MathUtils.lerp(currentOrbitYaw, orbitYawTarget, 0.11);

      const parallaxZoomAtten = THREE.MathUtils.clamp(
        currentSurfaceDist / Math.max(0.5, baseSurfaceDist),
        0.22,
        1.1
      );
      const tiltNorm = THREE.MathUtils.clamp(currentTiltRad / SIDE_VIEW_TILT_RAD, 0, 1);
      currentLookHeight = THREE.MathUtils.lerp(
        currentLookHeight,
        activeTipHeight * 0.48 * tiltNorm,
        0.12
      );

      const targetX = -smoothParallaxX * 0.06 * parallaxZoomAtten;
      const targetY = GLOBE_CENTER_Y - smoothParallaxY * 0.05 * parallaxZoomAtten;
      const targetZ = GLOBE_RADIUS + currentLookHeight;

      const effAz = currentOrbitYaw + smoothParallaxX * 0.08 * parallaxZoomAtten;
      const effTilt = THREE.MathUtils.clamp(
        currentTiltRad - smoothParallaxY * 0.045 * parallaxZoomAtten,
        0,
        MAX_TILT_RAD + 0.04
      );
      const sinT = Math.sin(effTilt);
      const cosT = Math.cos(effTilt);
      const sinA = Math.sin(effAz);
      const cosA = Math.cos(effAz);

      const camX = targetX + currentSurfaceDist * sinT * sinA;
      const camY = targetY + overviewLift * (1 - tiltNorm) - currentSurfaceDist * sinT * cosA;
      const camZ = targetZ + currentSurfaceDist * cosT;

      camera.up.set(-sinA * cosT, cosA * cosT, sinT).normalize();
      camera.position.set(camX, camY, camZ);
      lookAtCurrent.set(targetX, targetY, targetZ);
      camera.lookAt(lookAtCurrent);
    }

    renderer.render(scene, camera);

    if (calloutEl && !isFlying) {
      let targetHolder: THREE.Group | null = null;
      let targetTipH = 0;
      let cityText = '';
      let landmarkText = '';
      let hintText = '';
      let calloutId = '';

      const primaryIdx = hoveredPinIndex ?? (focusedWorldIndex === null ? (visiblePins[activePinRank]?.index ?? -1) : -1);
      if (primaryIdx !== -1 && pinEntries[primaryIdx]) {
        const pEntry = pinEntries[primaryIdx];
        targetHolder = pEntry.holder;
        targetTipH = pEntry.tipHeight;
        cityText = pEntry.story.cityLabel || 'GLOBAL';
        landmarkText = pEntry.story.landmarkName || '';
        const isFocused = primaryIdx === (visiblePins[activePinRank]?.index ?? -1);
        hintText = isFocused ? 'Click again to open ↗' : 'Click to focus';
        calloutId = `p:${primaryIdx}:${isFocused ? '1' : '0'}`;
      } else {
        const wIdx = hoveredWorldIndex ?? focusedWorldIndex ?? -1;
        const wEntry = worldEntries[wIdx];
        if (wEntry) {
          targetHolder = wEntry.holder;
          targetTipH = wEntry.tipHeight;
          cityText = `${wEntry.item.country.toUpperCase()} · ${wEntry.item.city}`;
          landmarkText = wEntry.item.name;
          hintText = wIdx === focusedWorldIndex ? 'Iconic World Landmark' : '3D Landmark · Click to fly';
          calloutId = `w:${wIdx}:${wIdx === focusedWorldIndex ? '1' : '0'}`;
        }
      }

      if (targetHolder) {
        const rect = stageWrap.getBoundingClientRect();
        tipWorldVec.set(0, targetTipH + 0.07, 0);
        targetHolder.localToWorld(tipWorldVec);
        globeRoot.getWorldPosition(globeWorldVec);

        const surfaceWorldDir = tipWorldVec.clone().sub(globeWorldVec).normalize();
        camDirVec.copy(camera.position).sub(globeWorldVec).normalize();

        if (surfaceWorldDir.dot(camDirVec) > 0.14) {
          projVec.copy(tipWorldVec).project(camera);
          const px = (projVec.x * 0.5 + 0.5) * rect.width;
          const py = (-projVec.y * 0.5 + 0.5) * rect.height;

          const left = THREE.MathUtils.clamp(px, 118, Math.max(118, rect.width - 118));
          const top = THREE.MathUtils.clamp(py - 16, 68, Math.max(68, rect.height - 62));

          calloutEl.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0) translate(-50%, -100%)`;
          calloutEl.classList.remove('hidden');

          if (lastCalloutKey !== calloutId) {
            lastCalloutKey = calloutId;
            if (calloutCityEl) calloutCityEl.textContent = cityText;
            if (calloutLandmarkEl) calloutLandmarkEl.textContent = landmarkText;
            if (calloutHintEl) calloutHintEl.textContent = hintText;
          }
        } else {
          calloutEl.classList.add('hidden');
        }
      } else {
        calloutEl.classList.add('hidden');
      }
    }

    rafId = requestAnimationFrame(animate);
  };

  rafId = requestAnimationFrame(animate);

  return {
    destroy: () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      canvas.removeEventListener('contextmenu', preventContextMenu);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('click', handleClick);
      canvas.removeEventListener('dblclick', handleDblClick);
      canvas.removeEventListener('wheel', handleWheel);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('keydown', onKeyDown);
      autoRotateBtn?.removeEventListener('click', onToggleAutoRotate);
      resetBtn?.removeEventListener('click', onResetStage);
      zoomInBtn?.removeEventListener('click', onZoomIn);
      zoomOutBtn?.removeEventListener('click', onZoomOut);
      tiltUpBtn?.removeEventListener('click', onTiltUp);
      tiltDownBtn?.removeEventListener('click', onTiltDown);
      sideViewBtn?.removeEventListener('click', onToggleSideView);
      prevBtn?.removeEventListener('click', onPrev);
      nextBtn?.removeEventListener('click', onNext);
      filterHandlers.forEach(({ btn, fn }) => btn.removeEventListener('click', fn));
      pinSelectHandlers.forEach(({ btn, fn }) => btn.removeEventListener('click', fn));
      revealTweens.forEach((tw) => tw.kill());
      gsap.killTweensOf(rotState);
      gsap.killTweensOf(flightState);
      ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
      disposeSceneResources(
        scene,
        renderer,
        pmremGenerator,
        envRT,
        roomEnv,
        createdTextures,
        globeMaps.dispose
      );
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
