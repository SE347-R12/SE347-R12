import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { navigate } from 'astro:transitions/client';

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
}

interface SceneCleanupHandle {
  destroy: () => void;
}

let activeHandle: SceneCleanupHandle | null = null;
let lifecycleListenersBound = false;

const PAPER_HEX = 0xf3f0e8;
const INK_HEX = 0x121212;
const VERMILION_HEX = 0xb83b24;
const GLOBE_RADIUS = 2.05;

const DOT_CONTINENT_VERTEX = `
  uniform float uTime;
  uniform vec3 uMouseLocal;
  uniform float uMouseActive;
  uniform float uOpacity;
  attribute float aSeed;
  varying float vMouseHeat;
  varying float vFogDepth;

  void main() {
    vec3 pos = position;
    vec3 normalDir = normalize(pos);
    float dist = distance(pos, uMouseLocal);
    float heat = smoothstep(0.95, 0.0, dist) * uMouseActive;
    pos += normalDir * (heat * 0.085 + sin(uTime * 1.1 + aSeed * 6.2831) * 0.008);

    vMouseHeat = heat;
    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    vFogDepth = -mvPosition.z;
    gl_PointSize = clamp((3.1 + heat * 2.4) * (10.5 / max(1.0, -mvPosition.z)), 1.6, 7.5);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const DOT_CONTINENT_FRAGMENT = `
  uniform vec3 uInkColor;
  uniform vec3 uAccentColor;
  uniform vec3 uFogColorSrgb;
  uniform float uFogDensity;
  uniform float uOpacity;
  varying float vMouseHeat;
  varying float vFogDepth;

  void main() {
    vec2 cxy = 2.0 * gl_PointCoord - 1.0;
    float r = dot(cxy, cxy);
    if (r > 1.0) discard;

    vec3 linearCol = mix(uInkColor, uAccentColor, vMouseHeat * 0.9);
    float alpha = (1.0 - smoothstep(0.55, 1.0, r)) * (0.78 + vMouseHeat * 0.22) * uOpacity;

    gl_FragColor = vec4(linearCol, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>

    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, uFogColorSrgb, clamp(fogFactor, 0.0, 1.0));
    gl_FragColor.a *= (1.0 - clamp(fogFactor, 0.0, 0.85));
  }
`;

const ARC_VERTEX = `
  varying vec2 vUv;
  varying float vFogDepth;

  void main() {
    vUv = uv;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vFogDepth = -mvPosition.z;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const ARC_FRAGMENT = `
  uniform float uTime;
  uniform float uOffset;
  uniform float uOpacity;
  uniform vec3 uBaseColor;
  uniform vec3 uPulseColor;
  uniform vec3 uFogColorSrgb;
  uniform float uFogDensity;
  varying vec2 vUv;
  varying float vFogDepth;

  void main() {
    float head = fract(uTime * 0.28 + uOffset);
    float d = abs(vUv.x - head);
    float wrapDist = min(d, 1.0 - d);
    float pulse = smoothstep(0.16, 0.0, wrapDist);

    vec3 linearCol = mix(uBaseColor, uPulseColor, pulse);
    float alpha = (0.28 + pulse * 0.72) * uOpacity;

    gl_FragColor = vec4(linearCol, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>

    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, uFogColorSrgb, clamp(fogFactor, 0.0, 1.0));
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
    float alpha = (ring1 + ring2) * 0.85 * uIntensity;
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

function inEllipse(
  lat: number,
  lon: number,
  cLat: number,
  cLon: number,
  rLat: number,
  rLon: number,
  rotDeg = 0
): boolean {
  const rad = (rotDeg * Math.PI) / 180;
  const dLat = lat - cLat;
  const dLon = lon - cLon;
  const u = dLon * Math.cos(rad) - dLat * Math.sin(rad);
  const v = dLon * Math.sin(rad) + dLat * Math.cos(rad);
  return (u * u) / (rLon * rLon) + (v * v) / (rLat * rLat) <= 1.0;
}

// Procedural cartographic landmass mask + subtle organic coastal wave
function isContinentLand(latDeg: number, lonDeg: number): boolean {
  const w = Math.sin(latDeg * 0.34) * Math.cos(lonDeg * 0.27) * 3.2;
  const lat = latDeg + w * 0.65;
  const lon = lonDeg + w;

  // North & Central America
  if (inEllipse(lat, lon, 54, -110, 17, 32, -18)) return true;
  if (inEllipse(lat, lon, 38, -98, 13, 22, -8)) return true;
  if (inEllipse(lat, lon, 20, -96, 9, 10, -35)) return true;
  if (inEllipse(lat, lon, 72, -42, 10, 16, 12)) return true; // Greenland

  // South America
  if (inEllipse(lat, lon, -6, -61, 14, 15, -15)) return true;
  if (inEllipse(lat, lon, -24, -64, 18, 9, 12)) return true;

  // Europe & UK
  if (inEllipse(lat, lon, 50, 14, 11, 20, 8)) return true;
  if (inEllipse(lat, lon, 62, 16, 8, 9, 32)) return true; // Scandinavia
  if (inEllipse(lat, lon, 54, -2, 4.5, 4, 0)) return true; // British Isles

  // Africa & Madagascar
  if (inEllipse(lat, lon, 16, 14, 17, 25, -4)) return true;
  if (inEllipse(lat, lon, -12, 24, 21, 13, 4)) return true;
  if (inEllipse(lat, lon, -19, 46.5, 7.5, 3.2, 18)) return true;

  // Middle East, Asia, India & SE Asia / Vietnam
  if (inEllipse(lat, lon, 25, 46, 11, 10, -25)) return true; // Arabian Peninsula
  if (inEllipse(lat, lon, 55, 88, 17, 48, 4)) return true; // Eurasia / Siberia
  if (inEllipse(lat, lon, 35, 106, 14, 24, -10)) return true; // East Asia / China
  if (inEllipse(lat, lon, 21, 78, 12, 8.5, 0)) return true; // India
  if (inEllipse(lat, lon, 16, 104, 11, 7.5, -18)) return true; // Vietnam & Indochina
  if (inEllipse(lat, lon, 36.5, 138, 6.5, 3.8, 35)) return true; // Japan
  if (inEllipse(lat, lon, -3, 115, 5.5, 16, -6)) return true; // Indonesia / Borneo

  // Australia
  if (inEllipse(lat, lon, -25, 134, 11.5, 18.5, -5)) return true;

  return false;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    grad.addColorStop(0, 'rgba(20, 18, 15, 0.25)');
    grad.addColorStop(0.55, 'rgba(20, 18, 15, 0.09)');
    grad.addColorStop(1, 'rgba(20, 18, 15, 0.0)');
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
      slug: 'kien-truc-islands-astro',
      title: 'Bản tin tổng hợp Công nghệ & Thế giới AstraPress',
      excerpt: 'Cập nhật đa nguồn theo thời gian thực.',
      category: 'technology',
      categoryLabel: 'Công nghệ',
      source: 'AstraPress',
      publishedLabel: 'Hôm nay',
      localCover: '/editorial-covers/fallback-news.svg',
      readingTime: 4,
      isRecent: true,
      lat: 21.03,
      lon: 105.85,
      cityLabel: 'HÀ NỘI',
    },
  ];
}

function shortestAngleTarget(currentY: number, targetY: number): number {
  let diff = (targetY - currentY) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return currentY + diff;
}

function updateRail(activeIndex: number) {
  const dots = document.querySelectorAll<HTMLElement>('[data-chapter-dot]');
  dots.forEach((dot, idx) => {
    const current = idx === activeIndex;
    dot.setAttribute('aria-current', current ? 'true' : 'false');
    dot.classList.toggle('bg-[#B83B24]', current);
    dot.classList.toggle('scale-125', current);
    dot.classList.toggle('bg-[#121212]/25', !current);
  });

  const label = document.getElementById('webgl-chapter-label');
  if (label) {
    label.textContent = `0${activeIndex + 1} / 04`;
  }
}

function disposeSceneResources(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  pmremGenerator: THREE.PMREMGenerator,
  envRT: THREE.WebGLRenderTarget,
  roomEnv: RoomEnvironment,
  textures: THREE.Texture[]
) {
  scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
      obj.geometry?.dispose();
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of materials) {
        mat?.dispose();
      }
    }
  });
  textures.forEach((tex) => tex.dispose());
  envRT.dispose();
  roomEnv.dispose();
  pmremGenerator.dispose();
  renderer.dispose();
}

function mountLandingScene(): SceneCleanupHandle | null {
  const canvas = document.getElementById('landing-3d-canvas') as HTMLCanvasElement | null;
  if (!canvas) return null;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fallbackBanner = document.getElementById('webgl-fallback-glow');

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

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PAPER_HEX);
  scene.fog = new THREE.FogExp2(PAPER_HEX, 0.036);

  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.65;

  const hemiLight = new THREE.HemisphereLight(0xfaf7f0, 0xd8d2c6, 0.7);
  scene.add(hemiLight);

  const studioKey = new THREE.DirectionalLight(0xfffdf8, 1.35);
  studioKey.position.set(6, 9, 7);
  scene.add(studioKey);

  const isDesktop = window.innerWidth >= 1024;
  const baseGlobeX = isDesktop ? 1.65 : 0;

  const camera = new THREE.PerspectiveCamera(
    42,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.1,
    80
  );
  const baseCamX = 0;
  const baseCamY = 0.35;
  const baseCamZ = isDesktop ? 6.8 : 8.2;
  camera.position.set(baseCamX, baseCamY, baseCamZ);
  const baseLookAt = new THREE.Vector3(baseGlobeX * 0.45, 0.0, 0);

  const globeRoot = new THREE.Group();
  globeRoot.position.set(baseGlobeX, 0.08, 0);
  scene.add(globeRoot);

  // Inner spinning pivot so dragging/targeting pins rotates globe+pins+continents together
  const globePivot = new THREE.Group();
  globeRoot.add(globePivot);

  const createdTextures: THREE.Texture[] = [];
  const fogSrgbVec = new THREE.Vector3(243 / 255, 240 / 255, 232 / 255);

  // 1. Matte Porcelain Core Sphere
  const sphereGeo = new THREE.SphereGeometry(GLOBE_RADIUS, 64, 64);
  const sphereMat = new THREE.MeshStandardMaterial({
    color: 0xeae5da,
    roughness: 0.78,
    metalness: 0.04,
  });
  const coreSphere = new THREE.Mesh(sphereGeo, sphereMat);
  globePivot.add(coreSphere);

  // 2. Cartographic Lat/Lon Hairline Graticule
  const graticuleMat = new THREE.LineBasicMaterial({
    color: INK_HEX,
    transparent: true,
    opacity: 0.13,
  });
  const gratRadius = GLOBE_RADIUS + 0.012;

  for (let lon = -180; lon < 180; lon += 30) {
    const pts: THREE.Vector3[] = [];
    for (let lat = -85; lat <= 85; lat += 5) {
      pts.push(latLonToVec3(lat, lon, gratRadius));
    }
    globePivot.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), graticuleMat));
  }
  for (const lat of [-60, -30, 0, 30, 60]) {
    const pts: THREE.Vector3[] = [];
    for (let lon = -180; lon <= 180; lon += 6) {
      pts.push(latLonToVec3(lat, lon, gratRadius));
    }
    globePivot.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), graticuleMat));
  }

  // 3. Procedural World Continents Dot-Matrix Shell (uMouse cursor reactive)
  const totalSamples = 4200;
  const goldenRatio = (1 + Math.sqrt(5)) / 2;
  const dotCoords: number[] = [];
  const dotSeeds: number[] = [];
  const dotRadius = GLOBE_RADIUS + 0.025;

  for (let i = 0; i < totalSamples; i++) {
    const yUnit = 1 - (i / (totalSamples - 1)) * 2;
    const latDeg = Math.asin(yUnit) * (180 / Math.PI);
    const lonDeg = (((i * 360) / goldenRatio) % 360) - 180;
    if (!isContinentLand(latDeg, lonDeg)) continue;

    const p = latLonToVec3(latDeg, lonDeg, dotRadius);
    dotCoords.push(p.x, p.y, p.z);
    dotSeeds.push((i % 97) / 97);
  }

  const continentGeo = new THREE.BufferGeometry();
  continentGeo.setAttribute('position', new THREE.Float32BufferAttribute(dotCoords, 3));
  continentGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(dotSeeds, 1));

  const continentUniforms = {
    uTime: { value: 0 },
    uMouseLocal: { value: new THREE.Vector3(0, 0, dotRadius) },
    uMouseActive: { value: 0 },
    uInkColor: { value: new THREE.Color(INK_HEX) },
    uAccentColor: { value: new THREE.Color(VERMILION_HEX) },
    uFogColorSrgb: { value: fogSrgbVec },
    uFogDensity: { value: 0.036 },
    uOpacity: { value: 1 },
  };
  const continentMat = new THREE.ShaderMaterial({
    vertexShader: DOT_CONTINENT_VERTEX,
    fragmentShader: DOT_CONTINENT_FRAGMENT,
    uniforms: continentUniforms,
    transparent: true,
    depthWrite: false,
    toneMapped: true,
  });
  const continentDots = new THREE.Points(continentGeo, continentMat);
  globePivot.add(continentDots);

  // 4. Two Thin Architectural Orbital Rings around GlobeRoot
  const ringInnerMat = new THREE.MeshStandardMaterial({
    color: 0x2b2926,
    roughness: 0.55,
    metalness: 0.35,
    transparent: true,
    opacity: 0.72,
  });
  const ringInner = new THREE.Mesh(new THREE.TorusGeometry(2.58, 0.012, 12, 128), ringInnerMat);
  ringInner.rotation.x = Math.PI * 0.4;
  ringInner.rotation.y = -0.25;
  globeRoot.add(ringInner);

  const ringOuterMat = new THREE.MeshStandardMaterial({
    color: 0xb68d40,
    roughness: 0.4,
    metalness: 0.55,
    transparent: true,
    opacity: 0.58,
  });
  const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.008, 12, 128), ringOuterMat);
  ringOuter.rotation.x = Math.PI * 0.55;
  ringOuter.rotation.y = 0.32;
  globeRoot.add(ringOuter);

  // 5. Soft Ground Contact Shadow right beneath the globe
  const shadowTex = createContactShadowTexture();
  createdTextures.push(shadowTex);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = -2.42;
  globeRoot.add(shadowPlane);

  // 6. 12 Geo-Pinned Story Beacons + Global Signal Arcs
  const stories = parseSceneStories();
  const stemGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.22, 8);
  stemGeo.translate(0, 0.11, 0);
  const headGeo = new THREE.SphereGeometry(0.082, 18, 18);
  const hitGeo = new THREE.SphereGeometry(0.22, 10, 10);
  const radarGeo = new THREE.PlaneGeometry(0.62, 0.62);

  const hitMeshes: THREE.Mesh[] = [];
  const arcUniformsList: Array<{ uTime: { value: number }; uOpacity: { value: number } }> = [];

  interface PinEntry {
    index: number;
    story: SceneStory;
    surfaceDir: THREE.Vector3;
    holder: THREE.Group;
    headMesh: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>;
    headMat: THREE.MeshStandardMaterial;
    stemMat: THREE.MeshStandardMaterial;
    hitMesh: THREE.Mesh;
    radarUniforms: {
      uTime: { value: number };
      uPhase: { value: number };
      uIntensity: { value: number };
      uAccentColor: { value: THREE.Color };
    } | null;
  }

  const pinEntries: PinEntry[] = [];
  const hubPos = latLonToVec3(21.03, 105.85, GLOBE_RADIUS + 0.04); // Hà Nội anchor for global arcs

  stories.forEach((story, idx) => {
    const lat = story.lat ?? 20;
    const lon = story.lon ?? idx * 30 - 150;
    const surfacePos = latLonToVec3(lat, lon, GLOBE_RADIUS);
    const surfaceDir = surfacePos.clone().normalize();

    const holder = new THREE.Group();
    holder.position.copy(surfacePos);
    holder.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), surfaceDir);
    globePivot.add(holder);

    const stemMat = new THREE.MeshStandardMaterial({
      color: INK_HEX,
      roughness: 0.65,
      metalness: 0.2,
      transparent: true,
      opacity: 0.9,
    });
    const stemMesh = new THREE.Mesh(stemGeo, stemMat);
    holder.add(stemMesh);

    const headMat = new THREE.MeshStandardMaterial({
      color: story.isRecent ? VERMILION_HEX : INK_HEX,
      roughness: 0.45,
      metalness: 0.15,
      transparent: true,
      opacity: 1,
    });
    const headMesh = new THREE.Mesh(headGeo, headMat);
    headMesh.position.y = 0.24;
    holder.add(headMesh);

    const hitMesh = new THREE.Mesh(
      hitGeo,
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.y = 0.24;
    hitMesh.userData.pinIndex = idx;
    holder.add(hitMesh);
    hitMeshes.push(hitMesh);

    let radarUniforms: PinEntry['radarUniforms'] = null;
    if (story.isRecent || idx === 0) {
      radarUniforms = {
        uTime: { value: 0 },
        uPhase: { value: idx * 0.23 },
        uIntensity: { value: 1.0 },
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
      const radarMesh = new THREE.Mesh(radarGeo, radarMat);
      radarMesh.rotation.x = -Math.PI / 2;
      radarMesh.position.y = 0.03;
      holder.add(radarMesh);
    }

    // Add curved signal arcs linking distant stories to Vietnam hub
    if (idx < 7 && surfacePos.distanceTo(hubPos) > 0.75) {
      const mid = hubPos.clone().lerp(surfacePos, 0.5).normalize().multiplyScalar(GLOBE_RADIUS + 0.72 + (idx % 2) * 0.22);
      const curve = new THREE.QuadraticBezierCurve3(hubPos, mid, surfacePos);
      const tubeGeo = new THREE.TubeGeometry(curve, 40, 0.01, 6, false);
      const arcU = {
        uTime: { value: 0 },
        uOffset: { value: idx * 0.19 },
        uOpacity: { value: 0.85 },
        uBaseColor: { value: new THREE.Color(0x52504a) },
        uPulseColor: { value: new THREE.Color(VERMILION_HEX) },
        uFogColorSrgb: { value: fogSrgbVec },
        uFogDensity: { value: 0.036 },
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
      surfaceDir,
      holder,
      headMesh,
      headMat,
      stemMat,
      hitMesh,
      radarUniforms,
    });
  });

  // Initial globe orientation facing the first pin cleanly
  const firstDir = pinEntries[0]?.surfaceDir || new THREE.Vector3(0, 0, 1);
  const rotState = {
    x: THREE.MathUtils.clamp(Math.asin(THREE.MathUtils.clamp(firstDir.y, -1, 1)) * 0.6, -0.5, 0.5),
    y: -Math.atan2(firstDir.x, firstDir.z),
  };
  globePivot.rotation.set(rotState.x, rotState.y, 0);

  // Sync Left #active-story-dock
  const dockIndexEl = document.getElementById('dock-index');
  const dockLocationEl = document.getElementById('dock-location');
  const dockCatEl = document.getElementById('dock-category');
  const dockDateEl = document.getElementById('dock-date');
  const dockImgEl = document.getElementById('dock-image') as HTMLImageElement | null;
  const dockTitleEl = document.getElementById('dock-title');
  const dockSourceEl = document.getElementById('dock-source');
  const dockTimeEl = document.getElementById('dock-reading-time');
  const dockLinkEl = document.getElementById('dock-link') as HTMLAnchorElement | null;

  let activeCategory = 'all';
  let visiblePins: PinEntry[] = [...pinEntries];
  let activePinRank = 0;
  let hoveredPinIndex: number | null = null;

  const updateDock = (entry: PinEntry, rank: number, total: number) => {
    if (dockIndexEl) {
      dockIndexEl.textContent = `${String(rank + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
    }
    if (dockLocationEl) dockLocationEl.textContent = entry.story.cityLabel || 'TOÀN CẦU';
    if (dockCatEl) dockCatEl.textContent = entry.story.categoryLabel;
    if (dockDateEl) dockDateEl.textContent = entry.story.publishedLabel;
    if (dockImgEl && entry.story.localCover) {
      dockImgEl.src = entry.story.localCover;
      dockImgEl.alt = entry.story.title;
    }
    if (dockTitleEl) dockTitleEl.textContent = entry.story.title;
    if (dockSourceEl) dockSourceEl.textContent = entry.story.source;
    if (dockTimeEl) dockTimeEl.textContent = `${entry.story.readingTime} phút đọc`;
    if (dockLinkEl) dockLinkEl.href = `/article/${entry.story.slug}`;
  };

  const refreshPinHighlights = () => {
    const activeGlobalIndex = visiblePins[activePinRank]?.index ?? 0;
    const visibleSet = new Set(visiblePins.map((p) => p.index));

    pinEntries.forEach((p) => {
      const inCat = visibleSet.has(p.index);
      const isFocused = p.index === activeGlobalIndex;
      const isHovered = p.index === hoveredPinIndex;

      const targetScale = isFocused ? 1.55 : isHovered ? 1.38 : inCat ? 1.0 : 0.6;
      gsap.to(p.headMesh.scale, {
        x: targetScale,
        y: targetScale,
        z: targetScale,
        duration: 0.35,
        ease: 'power2.out',
        overwrite: 'auto',
      });

      p.headMat.color.setHex(isFocused || isHovered || p.story.isRecent ? VERMILION_HEX : INK_HEX);
      p.headMat.opacity = inCat ? 1 : 0.25;
      p.stemMat.opacity = inCat ? 0.92 : 0.2;
      if (p.radarUniforms) {
        p.radarUniforms.uIntensity.value = isFocused ? 1.25 : inCat ? 0.85 : 0.12;
      }
    });
  };

  const focusPinByRank = (rank: number, animateSpin = true) => {
    if (visiblePins.length === 0) return;
    activePinRank = ((rank % visiblePins.length) + visiblePins.length) % visiblePins.length;
    const targetEntry = visiblePins[activePinRank];
    updateDock(targetEntry, activePinRank, visiblePins.length);
    refreshPinHighlights();

    if (animateSpin) {
      const d = targetEntry.surfaceDir;
      const desiredY = shortestAngleTarget(rotState.y, -Math.atan2(d.x, d.z));
      const desiredX = THREE.MathUtils.clamp(
        Math.asin(THREE.MathUtils.clamp(d.y, -1, 1)) * 0.65,
        -0.55,
        0.55
      );
      gsap.to(rotState, {
        x: desiredX,
        y: desiredY,
        duration: 0.78,
        ease: 'power3.out',
        overwrite: 'auto',
      });
    }
  };

  const applyCategoryFilter = (catSlug: string) => {
    activeCategory = catSlug;
    visiblePins =
      catSlug === 'all'
        ? [...pinEntries]
        : pinEntries.filter((p) => p.story.category === catSlug);
    if (visiblePins.length === 0) {
      visiblePins = [...pinEntries];
    }

    focusPinByRank(0, true);

    document.querySelectorAll<HTMLButtonElement>('[data-gallery-filter]').forEach((btn) => {
      const selected = btn.dataset.galleryFilter === catSlug;
      btn.classList.toggle('bg-[#121212]', selected);
      btn.classList.toggle('text-[#F3F0E8]', selected);
      btn.classList.toggle('border-[#121212]', selected);
      btn.classList.toggle('bg-[#FAF8F3]/95', !selected);
      btn.classList.toggle('text-[#52504A]', !selected);
      btn.classList.toggle('border-[#121212]/25', !selected);
    });

    document.querySelectorAll<HTMLElement>('[data-spotlight-card]').forEach((card) => {
      const match = catSlug === 'all' || card.dataset.category === catSlug;
      card.classList.toggle('hidden', !match);
    });
  };

  const filterButtons = document.querySelectorAll<HTMLButtonElement>('[data-gallery-filter]');
  const filterHandlers: Array<{ btn: HTMLButtonElement; fn: () => void }> = [];
  filterButtons.forEach((btn) => {
    const fn = () => applyCategoryFilter(btn.dataset.galleryFilter || 'all');
    btn.addEventListener('click', fn);
    filterHandlers.push({ btn, fn });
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
  };
  window.addEventListener('keydown', onKeyDown);

  // Smooth scrolling via Lenis + Scroll-linked pullback into Chapters 2–4
  let lenis: Lenis | null = null;
  if (!prefersReducedMotion) {
    lenis = new Lenis({
      duration: 1.1,
      smoothWheel: true,
      wheelMultiplier: 0.95,
    });
    lenis.on('scroll', ScrollTrigger.update);
  }

  const scrollState = {
    pullback: 0,
  };
  const scrollTimeline = gsap.timeline({
    scrollTrigger: document.getElementById('chapter-hero')
      ? {
          trigger: '#chapter-hero',
          start: 'top top',
          end: 'bottom top',
          scrub: 0.9,
        }
      : undefined,
  });
  scrollTimeline.to(scrollState, { pullback: 1, duration: 1, ease: 'none' });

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
        y: 20,
        opacity: 0,
        duration: 0.65,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: el,
          start: 'top 86%',
          once: true,
        },
      });
      revealTweens.push(tw);
    });
  }

  // Interactive Pointer State: Drag-to-Spin 360° + Raycast Pin Hover/Click + Cursor Parallax
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2(99, 99);
  let pointerInsideCanvas = false;
  let parallaxTargetX = 0;
  let parallaxTargetY = 0;
  let smoothParallaxX = 0;
  let smoothParallaxY = 0;

  let isDragging = false;
  let dragLastX = 0;
  let dragLastY = 0;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragMoved = 0;
  let inertiaVelX = 0;
  let inertiaVelY = 0;
  let lastHoverClock = 0;
  let isFlying = false;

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
    Boolean(target.closest('[data-ui-panel], a, button, input, select, header, footer, aside'));

  const handlePointerDown = (e: PointerEvent) => {
    if (isFlying || isUiTarget(e.target)) return;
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
    const normX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const normY = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
    parallaxTargetX = normX;
    parallaxTargetY = normY;

    if (isDragging) {
      const dx = e.clientX - dragLastX;
      const dy = e.clientY - dragLastY;
      dragLastX = e.clientX;
      dragLastY = e.clientY;
      dragMoved = Math.max(dragMoved, Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY));

      rotState.y += dx * 0.0065;
      rotState.x = THREE.MathUtils.clamp(rotState.x + dy * 0.0055, -0.58, 0.58);
      inertiaVelY = dx * 0.0065;
      inertiaVelX = dy * 0.0055;
      return;
    }

    if (isUiTarget(e.target) || isFlying) {
      pointerInsideCanvas = false;
      if (hoveredPinIndex !== null) {
        hoveredPinIndex = null;
        canvas.style.cursor = 'default';
        refreshPinHighlights();
      }
      return;
    }

    pointerInsideCanvas = true;
    pointerNdc.set(normX, normY);
  };

  const handlePointerUp = () => {
    if (!isDragging) return;
    isDragging = false;
    canvas.style.cursor = hoveredPinIndex !== null ? 'pointer' : 'grab';
  };

  const handleClick = (e: MouseEvent) => {
    if (isFlying || isUiTarget(e.target) || dragMoved > 8) return;

    const clickNdc = new THREE.Vector2(
      (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1,
      -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1
    );
    raycaster.setFromCamera(clickNdc, camera);
    const hits = raycaster.intersectObjects(hitMeshes, false);
    if (hits.length === 0) return;

    const hitGlobalIdx = hits[0].object.userData.pinIndex as number;
    let rankInVisible = visiblePins.findIndex((p) => p.index === hitGlobalIdx);
    if (rankInVisible === -1) {
      applyCategoryFilter('all');
      rankInVisible = visiblePins.findIndex((p) => p.index === hitGlobalIdx);
    }
    if (rankInVisible === -1) return;

    const chosen = visiblePins[rankInVisible];
    if (rankInVisible !== activePinRank) {
      focusPinByRank(rankInVisible, true);
      return;
    }

    // Clicked currently active centered pin -> smooth zoom into pin + Astro View Transition
    isFlying = true;
    canvas.style.cursor = 'wait';

    const pinWorld = new THREE.Vector3();
    chosen.headMesh.getWorldPosition(pinWorld);
    const globeWorld = new THREE.Vector3();
    globeRoot.getWorldPosition(globeWorld);
    const outward = pinWorld.clone().sub(globeWorld).normalize();
    const destCam = pinWorld.clone().addScaledVector(outward, 1.45);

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
      targetX: pinWorld.x,
      targetY: pinWorld.y,
      targetZ: pinWorld.z,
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
  };

  window.addEventListener('pointerdown', handlePointerDown);
  window.addEventListener('pointermove', handlePointerMove, { passive: true });
  window.addEventListener('pointerup', handlePointerUp);
  window.addEventListener('pointercancel', handlePointerUp);
  window.addEventListener('click', handleClick);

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
  const lookAtCurrent = baseLookAt.clone();
  const localMouseTarget = new THREE.Vector3(0, 0, dotRadius);

  // Initialize dock + pin scaling cleanly on mount
  focusPinByRank(0, false);

  const animate = (now: number) => {
    const dt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;
    elapsed += prefersReducedMotion ? dt * 0.25 : dt;

    smoothParallaxX = THREE.MathUtils.lerp(smoothParallaxX, parallaxTargetX, 0.06);
    smoothParallaxY = THREE.MathUtils.lerp(smoothParallaxY, parallaxTargetY, 0.06);

    // Drag momentum + gentle idle world spin when untouched
    if (!isDragging && !isFlying) {
      if (Math.abs(inertiaVelY) > 0.0005 || Math.abs(inertiaVelX) > 0.0005) {
        rotState.y += inertiaVelY;
        rotState.x = THREE.MathUtils.clamp(rotState.x + inertiaVelX, -0.58, 0.58);
        inertiaVelY *= 0.92;
        inertiaVelX *= 0.92;
      } else if (hoveredPinIndex === null && now - lastHoverClock > 800 && activeCategory === 'all') {
        rotState.y += dt * 0.085;
      }
    }

    globePivot.rotation.x = THREE.MathUtils.lerp(globePivot.rotation.x, rotState.x, 0.14);
    globePivot.rotation.y = THREE.MathUtils.lerp(globePivot.rotation.y, rotState.y, 0.14);

    // Orbital rings counter-rotation
    ringInner.rotation.z = elapsed * 0.12;
    ringOuter.rotation.z = -elapsed * 0.08;

    // Raycast pins + globe sphere for cursor dot reaction
    if (pointerInsideCanvas && !isDragging && !isFlying) {
      raycaster.setFromCamera(pointerNdc, camera);

      const sphereHits = raycaster.intersectObject(coreSphere, false);
      if (sphereHits.length > 0) {
        globePivot.worldToLocal(localMouseTarget.copy(sphereHits[0].point));
        continentUniforms.uMouseLocal.value.lerp(localMouseTarget, 0.25);
        continentUniforms.uMouseActive.value = THREE.MathUtils.lerp(
          continentUniforms.uMouseActive.value,
          1,
          0.16
        );
      } else {
        continentUniforms.uMouseActive.value = THREE.MathUtils.lerp(
          continentUniforms.uMouseActive.value,
          0,
          0.08
        );
      }

      const pinHits = raycaster.intersectObjects(hitMeshes, false);
      if (pinHits.length > 0) {
        const hitIdx = pinHits[0].object.userData.pinIndex as number;
        lastHoverClock = now;
        canvas.style.cursor = 'pointer';
        if (hoveredPinIndex !== hitIdx) {
          hoveredPinIndex = hitIdx;
          const rankInVis = visiblePins.findIndex((p) => p.index === hitIdx);
          if (rankInVis !== -1) {
            activePinRank = rankInVis;
            updateDock(visiblePins[rankInVis], rankInVis, visiblePins.length);
          }
          refreshPinHighlights();
        }
      } else if (hoveredPinIndex !== null) {
        hoveredPinIndex = null;
        canvas.style.cursor = 'grab';
        refreshPinHighlights();
      } else {
        canvas.style.cursor = 'grab';
      }
    } else if (!isDragging) {
      continentUniforms.uMouseActive.value = THREE.MathUtils.lerp(
        continentUniforms.uMouseActive.value,
        0,
        0.08
      );
    }

    const globeOpacity = THREE.MathUtils.clamp(1.0 - scrollState.pullback * 0.65, 0.35, 1.0);
    continentUniforms.uTime.value = elapsed;
    continentUniforms.uOpacity.value = globeOpacity;
    ringInnerMat.opacity = 0.72 * globeOpacity;
    ringOuterMat.opacity = 0.58 * globeOpacity;
    shadowMat.opacity = 0.85 * globeOpacity;
    graticuleMat.opacity = 0.13 * globeOpacity;

    arcUniformsList.forEach((arcU) => {
      arcU.uTime.value = elapsed;
      arcU.uOpacity.value = 0.85 * globeOpacity;
    });

    pinEntries.forEach((p) => {
      if (p.radarUniforms) p.radarUniforms.uTime.value = elapsed;
    });

    // Subtle scroll pullback + horizontal shift on lower chapters
    globeRoot.position.x = THREE.MathUtils.lerp(
      globeRoot.position.x,
      baseGlobeX + scrollState.pullback * (isDesktop ? 0.85 : 0),
      0.08
    );

    if (isFlying) {
      camera.position.set(flightState.camX, flightState.camY, flightState.camZ);
      lookAtCurrent.set(flightState.targetX, flightState.targetY, flightState.targetZ);
      camera.lookAt(lookAtCurrent);
    } else {
      const pullZ = scrollState.pullback * 2.5;
      const pullY = scrollState.pullback * 0.55;
      const desiredCamX = baseCamX + smoothParallaxX * 0.32;
      const desiredCamY = baseCamY + pullY + smoothParallaxY * 0.2;
      const desiredCamZ = baseCamZ + pullZ;

      camera.position.x = THREE.MathUtils.lerp(camera.position.x, desiredCamX, 0.08);
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, desiredCamY, 0.08);
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, desiredCamZ, 0.08);

      lookAtCurrent.x = THREE.MathUtils.lerp(
        lookAtCurrent.x,
        baseLookAt.x - smoothParallaxX * 0.12,
        0.08
      );
      lookAtCurrent.y = THREE.MathUtils.lerp(
        lookAtCurrent.y,
        baseLookAt.y - smoothParallaxY * 0.08,
        0.08
      );
      camera.lookAt(lookAtCurrent);
    }

    renderer.render(scene, camera);
    rafId = requestAnimationFrame(animate);
  };

  rafId = requestAnimationFrame(animate);

  return {
    destroy: () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('click', handleClick);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', handleResize);
      prevBtn?.removeEventListener('click', onPrev);
      nextBtn?.removeEventListener('click', onNext);
      railClickHandlers.forEach(({ btn, fn }) => btn.removeEventListener('click', fn));
      filterHandlers.forEach(({ btn, fn }) => btn.removeEventListener('click', fn));
      revealTweens.forEach((tw) => tw.kill());
      gsap.killTweensOf(rotState);
      gsap.killTweensOf(flightState);
      if (lenis) {
        gsap.ticker.remove(tickerFn);
        lenis.destroy();
      }
      scrollTimeline.kill();
      ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
      disposeSceneResources(scene, renderer, pmremGenerator, envRT, roomEnv, createdTextures);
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
