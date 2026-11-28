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
  image: string;
  isRecent: boolean;
}

interface CameraPreset {
  label: string;
  camOffsetX: number;
  camOffsetY: number;
  camOffsetZ: number;
  targetOffsetX: number;
  targetOffsetY: number;
  targetOffsetZ: number;
}

interface SceneCleanupHandle {
  destroy: () => void;
}

let activeHandle: SceneCleanupHandle | null = null;
let lifecycleListenersBound = false;

const PAPER_HEX = 0xf3f0e8;
const INK_HEX = 0x121212;
const VERMILION_HEX = 0xb83b24;
const FLOOR_Y = -1.65;

const DOT_MATRIX_VERTEX = `
  uniform float uTime;
  uniform vec3 uMouse;
  uniform float uMouseActive;
  attribute float aSeed;
  varying float vDistFactor;
  varying float vFogDepth;

  void main() {
    vec3 pos = position;
    vec2 delta = pos.xz - uMouse.xz;
    float d = length(delta);
    float influence = smoothstep(3.4, 0.0, d) * uMouseActive;
    vec2 pushDir = d > 0.001 ? normalize(delta) : vec2(0.0, 0.0);
    pos.xz += pushDir * influence * 0.42;
    pos.y += influence * 0.24 + sin(uTime * 1.1 + aSeed * 6.2831) * 0.022;

    vDistFactor = influence;
    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    vFogDepth = -mvPosition.z;
    gl_PointSize = clamp((3.2 + influence * 2.8) * (12.0 / max(1.0, -mvPosition.z)), 2.0, 9.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const DOT_MATRIX_FRAGMENT = `
  uniform vec3 uInkColor;
  uniform vec3 uAccentColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  varying float vDistFactor;
  varying float vFogDepth;

  void main() {
    vec2 cxy = 2.0 * gl_PointCoord - 1.0;
    float r = dot(cxy, cxy);
    if (r > 1.0) discard;

    vec3 base = mix(uInkColor, uAccentColor, vDistFactor * 0.9);
    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
    vec3 col = mix(base, uFogColor, clamp(fogFactor, 0.0, 1.0));
    float alpha = (1.0 - smoothstep(0.55, 1.0, r)) * (0.34 + vDistFactor * 0.56) * (1.0 - clamp(fogFactor, 0.0, 1.0));
    gl_FragColor = vec4(col, alpha);
  }
`;

const FOLIO_VERTEX = `
  uniform float uTime;
  uniform float uPhase;
  uniform float uHover;
  uniform vec2 uLocalMouse;
  varying vec2 vUv;
  varying float vBend;
  varying vec3 vNormalView;
  varying float vFogDepth;

  void main() {
    vUv = uv;
    vec3 pos = position;

    float breath = sin(uTime * 0.95 + uPhase) * 0.018 * uv.y;
    float dMouse = length(uv - uLocalMouse);
    float hoverCurl = exp(-dMouse * dMouse * 7.5) * uHover * 0.16;
    float foldWave = sin((uv.x - 0.5) * 3.14159 + uv.y * 1.4) * (0.032 + 0.055 * uHover);

    pos.z += breath + hoverCurl + foldWave;
    vBend = hoverCurl;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    vFogDepth = -mvPosition.z;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const FOLIO_FRAGMENT = `
  uniform sampler2D uMap;
  uniform float uHover;
  uniform float uDim;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  varying vec2 vUv;
  varying float vBend;
  varying vec3 vNormalView;
  varying float vFogDepth;

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    vec3 paperBack = vec3(0.918, 0.902, 0.863);
    vec3 surface = gl_FrontFacing ? tex.rgb : paperBack;

    vec3 lightDir = normalize(vec3(0.45, 0.72, 0.85));
    float diff = dot(normalize(vNormalView), lightDir) * 0.5 + 0.5;
    surface *= (0.88 + diff * 0.14);
    surface += vec3(0.035, 0.025, 0.018) * vBend * 2.4;

    surface = mix(surface, uFogColor, clamp(uDim, 0.0, 0.72));

    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
    vec3 finalColor = mix(surface, uFogColor, clamp(fogFactor, 0.0, 1.0));
    float alpha = tex.a * (1.0 - clamp(uDim, 0.0, 0.55));
    gl_FragColor = vec4(finalColor, alpha);
  }
`;

const RADAR_VERTEX = `
  varying vec2 vUv;
  varying float vFogDepth;

  void main() {
    vUv = uv;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vFogDepth = -mvPosition.z;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const RADAR_FRAGMENT = `
  uniform float uTime;
  uniform float uPhase;
  uniform float uIntensity;
  uniform vec3 uAccentColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  varying vec2 vUv;
  varying float vFogDepth;

  void main() {
    float r = length(vUv - 0.5) * 2.0;
    float wave1 = fract(uTime * 0.42 + uPhase);
    float ring1 = smoothstep(0.055, 0.0, abs(r - wave1));
    float wave2 = fract(uTime * 0.42 + uPhase + 0.5);
    float ring2 = smoothstep(0.045, 0.0, abs(r - wave2)) * 0.65;

    float alpha = (ring1 * (1.0 - wave1) + ring2 * (1.0 - wave2)) * 0.65 * uIntensity;
    if (r > 1.0 || alpha < 0.01) discard;

    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
    vec3 col = mix(uAccentColor, uFogColor, clamp(fogFactor, 0.0, 1.0));
    gl_FragColor = vec4(col, alpha * (1.0 - clamp(fogFactor, 0.0, 1.0)));
  }
`;

const CAMERA_PRESETS: Record<string, CameraPreset> = {
  all: {
    label: 'Toàn bộ',
    camOffsetX: 0,
    camOffsetY: 0,
    camOffsetZ: 0,
    targetOffsetX: 0,
    targetOffsetY: 0,
    targetOffsetZ: 0,
  },
  technology: {
    label: 'Công nghệ',
    camOffsetX: 2.35,
    camOffsetY: 0.05,
    camOffsetZ: -1.4,
    targetOffsetX: 1.55,
    targetOffsetY: 0.3,
    targetOffsetZ: 0.3,
  },
  world: {
    label: 'Thế giới',
    camOffsetX: -1.45,
    camOffsetY: -0.1,
    camOffsetZ: -1.1,
    targetOffsetX: -1.35,
    targetOffsetY: -0.05,
    targetOffsetZ: 0.65,
  },
  science: {
    label: 'Khoa học',
    camOffsetX: 1.95,
    camOffsetY: 1.05,
    camOffsetZ: -1.85,
    targetOffsetX: 1.1,
    targetOffsetY: 1.1,
    targetOffsetZ: -0.75,
  },
  vietnam: {
    label: 'Việt Nam',
    camOffsetX: 0.9,
    camOffsetY: -0.55,
    camOffsetZ: -1.7,
    targetOffsetX: 0.5,
    targetOffsetY: -0.3,
    targetOffsetZ: 1.3,
  },
  culture: {
    label: 'Văn hóa',
    camOffsetX: -0.85,
    camOffsetY: 0.95,
    camOffsetZ: -1.65,
    targetOffsetX: -0.75,
    targetOffsetY: 1.0,
    targetOffsetZ: -0.65,
  },
};

function resolveCanvasFonts(): { serif: string; mono: string } {
  const h1El = document.querySelector('h1');
  const monoEl = document.querySelector('.font-mono-code');
  const serif = h1El ? getComputedStyle(h1El).fontFamily : '"Times New Roman", serif';
  const mono = monoEl ? getComputedStyle(monoEl).fontFamily : '"Courier New", monospace';
  return { serif, mono };
}

function drawFolioCanvas(canvas: HTMLCanvasElement, story: SceneStory, index: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const { serif, mono } = resolveCanvasFonts();

  // Ivory Swiss paper sheet
  ctx.fillStyle = '#FAF8F3';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer sharp border
  ctx.strokeStyle = '#121212';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);

  // Top masthead bar
  ctx.fillStyle = '#121212';
  ctx.fillRect(36, 40, canvas.width - 72, 3);

  // Issue index & category tag
  ctx.font = `700 17px ${mono}`;
  ctx.fillStyle = '#B83B24';
  ctx.fillText(story.categoryLabel.toUpperCase(), 38, 76);

  ctx.fillStyle = '#52504A';
  ctx.textAlign = 'right';
  ctx.fillText(`NO. ${String(index + 1).padStart(2, '0')}`, canvas.width - 38, 76);
  ctx.textAlign = 'left';

  // Hairline divider
  ctx.fillStyle = 'rgba(18,18,18,0.22)';
  ctx.fillRect(36, 94, canvas.width - 72, 1.5);

  // Recent live indicator dot + label
  if (story.isRecent) {
    ctx.fillStyle = '#B83B24';
    ctx.fillRect(36, 118, 10, 10);
    ctx.font = `700 13px ${mono}`;
    ctx.fillText('MỚI CẬP NHẬT', 56, 128);
  } else {
    ctx.font = `500 13px ${mono}`;
    ctx.fillStyle = '#52504A';
    ctx.fillText(story.publishedLabel, 36, 128);
  }

  // Wrapped Editorial Headline
  ctx.fillStyle = '#121212';
  ctx.font = `600 32px ${serif}`;
  const words = story.title.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  const maxW = canvas.width - 76;

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width > maxW && current) {
      lines.push(current);
      current = word;
      if (lines.length >= 6) break;
    } else {
      current = candidate;
    }
  }
  if (current && lines.length < 6) {
    lines.push(current);
  }

  let yCursor = 186;
  for (const line of lines) {
    ctx.fillText(line, 36, yCursor);
    yCursor += 44;
  }

  // Subtle Swiss architectural rules representing printed columns
  ctx.fillStyle = 'rgba(18,18,18,0.16)';
  const ruleStartY = Math.max(yCursor + 24, 475);
  for (let r = 0; r < 4; r++) {
    const ry = ruleStartY + r * 20;
    if (ry < 575) {
      ctx.fillRect(36, ry, r === 3 ? (canvas.width - 72) * 0.65 : canvas.width - 72, 2);
    }
  }

  // Bottom footer rule & source
  ctx.fillStyle = '#121212';
  ctx.fillRect(36, 602, canvas.width - 72, 2);
  ctx.font = `700 14px ${mono}`;
  ctx.fillStyle = '#121212';
  ctx.fillText(story.source.slice(0, 22).toUpperCase(), 36, 632);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#B83B24';
  ctx.fillText('ĐỌC BÀI ↗', canvas.width - 36, 632);
  ctx.textAlign = 'left';
}

function createFolioTexture(
  story: SceneStory,
  index: number,
  maxAnisotropy: number
): { canvas: HTMLCanvasElement; texture: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 672;
  drawFolioCanvas(canvas, story, index);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, maxAnisotropy);
  texture.needsUpdate = true;
  return { canvas, texture };
}

function parseSceneStories(): SceneStory[] {
  const scriptEl = document.getElementById('landing-3d-stories');
  if (scriptEl?.textContent) {
    try {
      const parsed = JSON.parse(scriptEl.textContent) as SceneStory[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.slice(0, 10);
      }
    } catch {
      // Fallback handled below
    }
  }

  return [
    {
      slug: 'kien-truc-islands-astro',
      title: 'Kiến trúc Islands & Tòa soạn Kỹ thuật số Hiện đại',
      excerpt: 'Tối ưu JavaScript theo từng vùng tương tác để trang đọc báo nhẹ và sắc nét.',
      category: 'technology',
      categoryLabel: 'Công nghệ',
      source: 'AstraPress Editorial',
      publishedLabel: 'Hôm nay',
      image: '/editorial-covers/islands-arch.svg',
      isRecent: true,
    },
  ];
}

function slotCoordinatesForCategory(
  category: string,
  idxInCat: number,
  centerOffsetX: number
): THREE.Vector3 {
  const shift = centerOffsetX;
  switch (category) {
    case 'technology':
      return idxInCat % 2 === 0
        ? new THREE.Vector3(shift + 1.9, 0.85, 0.85)
        : new THREE.Vector3(shift + 2.85, -0.35, -0.45);
    case 'world':
      return idxInCat % 2 === 0
        ? new THREE.Vector3(shift - 1.55, 0.2, 0.95)
        : new THREE.Vector3(shift - 2.1, -0.65, -0.65);
    case 'science':
      return idxInCat % 2 === 0
        ? new THREE.Vector3(shift + 1.05, 1.85, -1.25)
        : new THREE.Vector3(shift + 2.5, 1.45, -1.95);
    case 'vietnam':
      return idxInCat % 2 === 0
        ? new THREE.Vector3(shift + 0.05, -0.35, 1.95)
        : new THREE.Vector3(shift + 1.45, -0.7, 1.75);
    case 'culture':
    default:
      return idxInCat % 2 === 0
        ? new THREE.Vector3(shift - 0.85, 1.72, -1.05)
        : new THREE.Vector3(shift - 2.05, 1.25, -1.75);
  }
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

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PAPER_HEX);
  scene.fog = new THREE.FogExp2(PAPER_HEX, 0.035);

  const camera = new THREE.PerspectiveCamera(
    42,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.1,
    100
  );
  const isDesktop = window.innerWidth >= 1024;
  const centerX = isDesktop ? 2.15 : 0;
  camera.position.set(isDesktop ? -0.35 : 0, 1.45, isDesktop ? 8.6 : 9.8);

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;

  // Studio HDRI environment with PMREM + RoomEnvironment (0 external HDR requests)
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.72;

  const hemiLight = new THREE.HemisphereLight(0xfaf7f0, 0xd8d3c8, 0.65);
  scene.add(hemiLight);

  const studioKey = new THREE.DirectionalLight(0xfffdf8, 1.3);
  studioKey.position.set(6.5, 11, 6.5);
  scene.add(studioKey);

  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  // 1. Cursor-Reactive Dot-Matrix Newsprint Floor
  const gridDim = 44;
  const gridSpan = 28;
  const dotCount = gridDim * gridDim;
  const dotPositions = new Float32Array(dotCount * 3);
  const dotSeeds = new Float32Array(dotCount);
  let ptr = 0;
  for (let gx = 0; gx < gridDim; gx++) {
    for (let gz = 0; gz < gridDim; gz++) {
      const u = gx / (gridDim - 1) - 0.5;
      const v = gz / (gridDim - 1) - 0.5;
      const idx = gx * gridDim + gz;
      dotPositions[ptr++] = u * gridSpan + centerX * 0.4;
      dotPositions[ptr++] = FLOOR_Y;
      dotPositions[ptr++] = v * gridSpan;
      dotSeeds[idx] = ((idx * 37) % 100) / 100;
    }
  }

  const dotGeo = new THREE.BufferGeometry();
  dotGeo.setAttribute('position', new THREE.BufferAttribute(dotPositions, 3));
  dotGeo.setAttribute('aSeed', new THREE.BufferAttribute(dotSeeds, 1));

  const dotUniforms = {
    uTime: { value: 0 },
    uMouse: { value: new THREE.Vector3(centerX, FLOOR_Y, 0) },
    uMouseActive: { value: 0 },
    uInkColor: { value: new THREE.Color(INK_HEX) },
    uAccentColor: { value: new THREE.Color(VERMILION_HEX) },
    uFogColor: { value: new THREE.Color(PAPER_HEX) },
    uFogDensity: { value: 0.035 },
  };

  const dotMat = new THREE.ShaderMaterial({
    vertexShader: DOT_MATRIX_VERTEX,
    fragmentShader: DOT_MATRIX_FRAGMENT,
    uniforms: dotUniforms,
    transparent: true,
    depthWrite: false,
  });
  const dotMatrix = new THREE.Points(dotGeo, dotMat);
  worldGroup.add(dotMatrix);

  // 2. Sculpted Matte Ceramic Plinth & Frosted Architectural Glass Monolith
  const plinthGroup = new THREE.Group();
  plinthGroup.position.set(centerX, 0.1, 0);
  worldGroup.add(plinthGroup);

  const ceramicMat = new THREE.MeshStandardMaterial({
    color: 0xe5e0d4,
    roughness: 0.8,
    metalness: 0.02,
  });
  const charcoalMat = new THREE.MeshStandardMaterial({
    color: 0x1e1d1b,
    roughness: 0.72,
    metalness: 0.06,
  });
  const frostedGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xfaf8f3,
    roughness: 0.35,
    metalness: 0.0,
    transmission: 0.55,
    thickness: 0.35,
    ior: 1.36,
    transparent: true,
    opacity: 0.86,
  });

  const baseSlab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.24, 1.55), ceramicMat);
  baseSlab.position.set(0, -1.62, 0);
  plinthGroup.add(baseSlab);

  const midBlock = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.95, 0.36), ceramicMat);
  midBlock.position.set(-0.22, -0.52, -0.18);
  midBlock.rotation.y = 0.24;
  plinthGroup.add(midBlock);

  const spineRule = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.35, 0.42), charcoalMat);
  spineRule.position.set(0.26, -0.35, -0.14);
  spineRule.rotation.y = 0.24;
  plinthGroup.add(spineRule);

  const glassPaneA = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.85, 0.05), frostedGlassMat);
  glassPaneA.position.set(0.2, 0.35, 0.18);
  glassPaneA.rotation.y = -0.32;
  plinthGroup.add(glassPaneA);

  const glassPaneB = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.4, 0.05), frostedGlassMat);
  glassPaneB.position.set(-0.45, 0.65, -0.36);
  glassPaneB.rotation.y = 0.38;
  plinthGroup.add(glassPaneB);

  const vernierStrip = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.035, 0.035), new THREE.MeshStandardMaterial({
    color: VERMILION_HEX,
    roughness: 0.62,
    metalness: 0.05,
  }));
  vernierStrip.position.set(0.1, -0.95, 0.55);
  vernierStrip.rotation.y = -0.14;
  plinthGroup.add(vernierStrip);

  // 3. 10 Interactive Folded Newsprint Story Folios + Hairline Tethers + Radar Pulses
  const stories = parseSceneStories();
  const folioGroup = new THREE.Group();
  worldGroup.add(folioGroup);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const createdTextures: THREE.CanvasTexture[] = [];
  const catCounters: Record<string, number> = {};

  interface FolioEntry {
    story: SceneStory;
    mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
    basePos: THREE.Vector3;
    phase: number;
    uniforms: {
      uTime: { value: number };
      uPhase: { value: number };
      uHover: { value: number };
      uDim: { value: number };
      uLocalMouse: { value: THREE.Vector2 };
      uMap: { value: THREE.Texture };
      uFogColor: { value: THREE.Color };
      uFogDensity: { value: number };
    };
    tetherGeo: THREE.BufferGeometry;
    radarUniforms: {
      uTime: { value: number };
      uPhase: { value: number };
      uIntensity: { value: number };
      uAccentColor: { value: THREE.Color };
      uFogColor: { value: THREE.Color };
      uFogDensity: { value: number };
    } | null;
  }

  const folioEntries: FolioEntry[] = [];
  const canvasTexBindings: Array<{
    canvas: HTMLCanvasElement;
    texture: THREE.CanvasTexture;
    story: SceneStory;
    idx: number;
  }> = [];
  const folioGeo = new THREE.PlaneGeometry(1.12, 1.48, 18, 22);
  const radarGeo = new THREE.PlaneGeometry(1.05, 1.05);
  radarGeo.rotateX(-Math.PI / 2);

  stories.forEach((story, idx) => {
    const catCount = catCounters[story.category] || 0;
    catCounters[story.category] = catCount + 1;

    const basePos = slotCoordinatesForCategory(story.category, catCount, centerX);
    const { canvas: folioCanvas, texture } = createFolioTexture(story, idx, maxAniso);
    createdTextures.push(texture);
    canvasTexBindings.push({ canvas: folioCanvas, texture, story, idx });

    const uniforms = {
      uTime: { value: 0 },
      uPhase: { value: idx * 0.85 },
      uHover: { value: 0 },
      uDim: { value: 0 },
      uLocalMouse: { value: new THREE.Vector2(0.5, 0.5) },
      uMap: { value: texture },
      uFogColor: { value: new THREE.Color(PAPER_HEX) },
      uFogDensity: { value: 0.035 },
    };

    const mat = new THREE.ShaderMaterial({
      vertexShader: FOLIO_VERTEX,
      fragmentShader: FOLIO_FRAGMENT,
      uniforms,
      side: THREE.DoubleSide,
      transparent: true,
    });

    const mesh = new THREE.Mesh(folioGeo, mat);
    mesh.position.copy(basePos);
    mesh.userData.folioIndex = idx;
    folioGroup.add(mesh);

    // Charcoal hairline tether down to the dot-matrix floor
    const tetherPositions = new Float32Array([
      basePos.x,
      basePos.y - 0.74,
      basePos.z,
      basePos.x,
      FLOOR_Y + 0.02,
      basePos.z,
    ]);
    const tetherGeo = new THREE.BufferGeometry();
    tetherGeo.setAttribute('position', new THREE.BufferAttribute(tetherPositions, 3));
    const tetherMat = new THREE.LineBasicMaterial({
      color: INK_HEX,
      transparent: true,
      opacity: 0.22,
    });
    const tetherLine = new THREE.Line(tetherGeo, tetherMat);
    folioGroup.add(tetherLine);

    let radarUniforms: FolioEntry['radarUniforms'] = null;
    if (story.isRecent) {
      radarUniforms = {
        uTime: { value: 0 },
        uPhase: { value: idx * 0.27 },
        uIntensity: { value: 1.0 },
        uAccentColor: { value: new THREE.Color(VERMILION_HEX) },
        uFogColor: { value: new THREE.Color(PAPER_HEX) },
        uFogDensity: { value: 0.035 },
      };
      const radarMat = new THREE.ShaderMaterial({
        vertexShader: RADAR_VERTEX,
        fragmentShader: RADAR_FRAGMENT,
        uniforms: radarUniforms,
        transparent: true,
        depthWrite: false,
      });
      const radarMesh = new THREE.Mesh(radarGeo, radarMat);
      radarMesh.position.set(basePos.x, FLOOR_Y + 0.025, basePos.z);
      folioGroup.add(radarMesh);
    }

    folioEntries.push({
      story,
      mesh,
      basePos,
      phase: idx * 0.85,
      uniforms,
      tetherGeo,
      radarUniforms,
    });
  });

  // Smooth scrolling via Lenis + GSAP ScrollTrigger (no OrbitControls zoom hijacking)
  let lenis: Lenis | null = null;
  if (!prefersReducedMotion) {
    lenis = new Lenis({
      duration: 1.1,
      smoothWheel: true,
      wheelMultiplier: 0.95,
    });
    lenis.on('scroll', ScrollTrigger.update);
  }

  const baseCamX = isDesktop ? -0.35 : 0;
  const baseCamY = 1.45;
  const baseCamZ = isDesktop ? 8.6 : 9.8;
  const baseTargetX = isDesktop ? 1.5 : 0;
  const baseTargetY = 0.35;
  const baseTargetZ = 0;

  // Redraw 3D paper folios once web fonts (Newsreader & JetBrains Mono) finish loading
  let destroyed = false;
  document.fonts?.ready.then(() => {
    if (destroyed) return;
    canvasTexBindings.forEach((item) => {
      drawFolioCanvas(item.canvas, item.story, item.idx);
      item.texture.needsUpdate = true;
    });
  });

  const scrollState = {
    camX: baseCamX,
    camY: baseCamY,
    camZ: baseCamZ,
    targetX: baseTargetX,
    targetY: baseTargetY,
    targetZ: baseTargetZ,
    worldRotY: 0,
  };

  const presetState = {
    camOffsetX: 0,
    camOffsetY: 0,
    camOffsetZ: 0,
    targetOffsetX: 0,
    targetOffsetY: 0,
    targetOffsetZ: 0,
  };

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
        camX: isDesktop ? -1.45 : -0.35,
        camY: 1.05,
        camZ: isDesktop ? 6.5 : 8.2,
        targetX: isDesktop ? 0.6 : 0,
        targetY: 0.45,
        worldRotY: 0.24,
        duration: 1,
        ease: 'none',
      })
      .to(scrollState, {
        camX: 0.25,
        camY: 1.55,
        camZ: isDesktop ? 5.6 : 7.4,
        targetX: centerX * 0.45,
        targetY: 0.65,
        worldRotY: -0.22,
        duration: 1,
        ease: 'none',
      })
      .to(scrollState, {
        camX: baseCamX,
        camY: 1.85,
        camZ: 7.2,
        targetX: centerX * 0.35,
        targetY: 0.45,
        worldRotY: 0.08,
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

  // Interactive State: Mouse Parallax, Raycasting Hover, Click-to-Fly & Camera Preset HUD
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2(99, 99);
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -FLOOR_Y);
  const floorHitPoint = new THREE.Vector3();

  let parallaxTargetX = 0;
  let parallaxTargetY = 0;
  let pointerClientX = 0;
  let pointerClientY = 0;
  let pointerInsideCanvas = false;
  let hoveredIndex: number | null = null;
  let activeCategory = 'all';
  let recentOnly = false;
  let isFlying = false;
  let pointerDownX = 0;
  let pointerDownY = 0;

  const flightState = {
    camX: 0,
    camY: 0,
    camZ: 0,
    targetX: 0,
    targetY: 0,
    targetZ: 0,
  };

  const tooltipEl = document.getElementById('landing-3d-tooltip');
  const tooltipCatEl = document.getElementById('tooltip-category');
  const tooltipDateEl = document.getElementById('tooltip-date');
  const tooltipImgEl = document.getElementById('tooltip-image') as HTMLImageElement | null;
  const tooltipTitleEl = document.getElementById('tooltip-title');
  const tooltipSourceEl = document.getElementById('tooltip-source');
  const hudStatusEl = document.getElementById('hud-status');

  const positionTooltip = (cx: number, cy: number) => {
    if (!tooltipEl) return;
    const width = 288;
    const height = 250;
    const tx = Math.min(Math.max(12, cx + 18), Math.max(12, window.innerWidth - width - 14));
    const ty = Math.min(Math.max(76, cy - 28), Math.max(76, window.innerHeight - height - 14));
    tooltipEl.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
  };

  const hideTooltip = () => {
    if (!tooltipEl) return;
    tooltipEl.classList.add('opacity-0');
    tooltipEl.classList.remove('opacity-100');
  };

  const showTooltipForStory = (story: SceneStory, cx: number, cy: number) => {
    if (!tooltipEl) return;
    if (tooltipCatEl) tooltipCatEl.textContent = story.categoryLabel;
    if (tooltipDateEl) tooltipDateEl.textContent = story.publishedLabel;
    if (tooltipTitleEl) tooltipTitleEl.textContent = story.title;
    if (tooltipSourceEl) tooltipSourceEl.textContent = story.source;
    if (tooltipImgEl && tooltipImgEl.src !== story.image) {
      tooltipImgEl.src = story.image;
      tooltipImgEl.alt = story.title;
    }
    positionTooltip(cx, cy);
    tooltipEl.classList.remove('opacity-0');
    tooltipEl.classList.add('opacity-100');
  };

  const matchesFilter = (story: SceneStory) => {
    const catMatch = activeCategory === 'all' || story.category === activeCategory;
    const recMatch = !recentOnly || story.isRecent;
    return catMatch && recMatch;
  };

  const refreshFolioStates = () => {
    let matchCount = 0;
    folioEntries.forEach((entry, idx) => {
      const matched = matchesFilter(entry.story);
      if (matched) matchCount++;

      const isHovered = hoveredIndex === idx;
      const somethingHovered = hoveredIndex !== null;

      let targetDim = 0;
      if (!matched) {
        targetDim = 0.68;
      } else if (somethingHovered && !isHovered) {
        targetDim = 0.45;
      }

      gsap.to(entry.uniforms.uDim, {
        value: targetDim,
        duration: 0.35,
        ease: 'power2.out',
        overwrite: 'auto',
      });
      gsap.to(entry.uniforms.uHover, {
        value: isHovered ? 1 : 0,
        duration: 0.32,
        ease: 'power2.out',
        overwrite: 'auto',
      });
      gsap.to(entry.mesh.scale, {
        x: isHovered ? 1.1 : matched ? 1.0 : 0.9,
        y: isHovered ? 1.1 : matched ? 1.0 : 0.9,
        z: 1,
        duration: 0.32,
        ease: 'power2.out',
        overwrite: 'auto',
      });

      if (entry.radarUniforms) {
        gsap.to(entry.radarUniforms.uIntensity, {
          value: matched ? 1.0 : 0.15,
          duration: 0.35,
          overwrite: 'auto',
        });
      }
    });

    // Update Chapter 3 Spotlight cards filter in sync
    document.querySelectorAll<HTMLElement>('[data-spotlight-card]').forEach((card) => {
      const cardCat = card.dataset.category || '';
      const cardRecent = card.dataset.recent === '1';
      const show =
        (activeCategory === 'all' || cardCat === activeCategory) && (!recentOnly || cardRecent);
      card.classList.toggle('hidden', !show);
    });

    if (hudStatusEl) {
      const presetInfo = CAMERA_PRESETS[activeCategory] || CAMERA_PRESETS.all;
      const modeTag = recentOnly ? ' · Tin mới 24h' : '';
      hudStatusEl.textContent = `Góc nhìn: ${presetInfo.label}${modeTag} (${matchCount} bản tin 3D)`;
    }
  };

  const applyCameraPreset = (catSlug: string) => {
    activeCategory = catSlug;
    const preset = CAMERA_PRESETS[catSlug] || CAMERA_PRESETS.all;
    gsap.to(presetState, {
      camOffsetX: preset.camOffsetX,
      camOffsetY: preset.camOffsetY,
      camOffsetZ: preset.camOffsetZ,
      targetOffsetX: preset.targetOffsetX,
      targetOffsetY: preset.targetOffsetY,
      targetOffsetZ: preset.targetOffsetZ,
      duration: 0.9,
      ease: 'power3.inOut',
      overwrite: 'auto',
    });

    document.querySelectorAll<HTMLButtonElement>('[data-camera-preset]').forEach((btn) => {
      const isSelected = btn.dataset.cameraPreset === catSlug;
      btn.classList.toggle('bg-[#121212]', isSelected);
      btn.classList.toggle('text-[#F3F0E8]', isSelected);
      btn.classList.toggle('border-[#121212]', isSelected);
      btn.classList.toggle('bg-[#FAF8F3]', !isSelected);
      btn.classList.toggle('text-[#52504A]', !isSelected);
      btn.classList.toggle('border-[#121212]/20', !isSelected);
    });

    refreshFolioStates();
  };

  const presetButtons = document.querySelectorAll<HTMLButtonElement>('[data-camera-preset]');
  const presetClickHandlers: Array<{ btn: HTMLButtonElement; fn: () => void }> = [];
  presetButtons.forEach((btn) => {
    const fn = () => {
      const cat = btn.dataset.cameraPreset || 'all';
      applyCameraPreset(cat);
    };
    btn.addEventListener('click', fn);
    presetClickHandlers.push({ btn, fn });
  });

  const recentToggleBtn = document.querySelector<HTMLButtonElement>('[data-recent-toggle]');
  const onRecentToggle = () => {
    recentOnly = !recentOnly;
    if (recentToggleBtn) {
      recentToggleBtn.setAttribute('aria-pressed', recentOnly ? 'true' : 'false');
      recentToggleBtn.classList.toggle('bg-[#B83B24]', recentOnly);
      recentToggleBtn.classList.toggle('text-[#F3F0E8]', recentOnly);
      recentToggleBtn.classList.toggle('border-[#B83B24]', recentOnly);
      recentToggleBtn.classList.toggle('bg-[#FAF8F3]', !recentOnly);
      recentToggleBtn.classList.toggle('text-[#B83B24]', !recentOnly);
    }
    refreshFolioStates();
  };
  recentToggleBtn?.addEventListener('click', onRecentToggle);

  const isUiTarget = (target: EventTarget | null) =>
    target instanceof Element &&
    Boolean(target.closest('[data-ui-panel], a, button, input, select, header, footer, aside'));

  const handlePointerMove = (e: PointerEvent) => {
    pointerClientX = e.clientX;
    pointerClientY = e.clientY;
    const normX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const normY = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;

    // Mouse Parallax & Elastic Camera Rig input (+-6 deg gentle response)
    parallaxTargetX = normX;
    parallaxTargetY = normY;

    if (isUiTarget(e.target) || isFlying) {
      pointerInsideCanvas = false;
      if (hoveredIndex !== null) {
        hoveredIndex = null;
        canvas.style.cursor = 'default';
        hideTooltip();
        refreshFolioStates();
      }
      return;
    }

    pointerInsideCanvas = true;
    pointerNdc.set(normX, normY);
    if (hoveredIndex !== null) {
      positionTooltip(e.clientX, e.clientY);
    }
  };

  const handlePointerDown = (e: PointerEvent) => {
    pointerDownX = e.clientX;
    pointerDownY = e.clientY;
  };

  const handleClick = (e: MouseEvent) => {
    if (isFlying || isUiTarget(e.target)) return;
    const dragDist = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
    if (dragDist > 8) return;

    const clickNdc = new THREE.Vector2(
      (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1,
      -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1
    );
    raycaster.setFromCamera(clickNdc, camera);
    const hits = raycaster.intersectObjects(
      folioEntries.map((entry) => entry.mesh),
      false
    );
    if (hits.length === 0) return;

    const hitIdx = hits[0].object.userData.folioIndex as number;
    const chosen = folioEntries[hitIdx];
    if (!chosen) return;

    // Click-to-Fly toward hovered 3D folio, then trigger Astro View Transition
    isFlying = true;
    canvas.style.cursor = 'wait';
    hideTooltip();

    const targetWorldPos = new THREE.Vector3();
    chosen.mesh.getWorldPosition(targetWorldPos);
    const targetQuat = new THREE.Quaternion();
    chosen.mesh.getWorldQuaternion(targetQuat);
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(targetQuat).normalize();
    const destCam = targetWorldPos.clone().addScaledVector(forward, 1.95);

    flightState.camX = camera.position.x;
    flightState.camY = camera.position.y;
    flightState.camZ = camera.position.z;
    flightState.targetX = lookAtCurrent.x;
    flightState.targetY = lookAtCurrent.y;
    flightState.targetZ = lookAtCurrent.z;

    gsap.to(flightState, {
      camX: destCam.x,
      camY: destCam.y + 0.08,
      camZ: destCam.z,
      targetX: targetWorldPos.x,
      targetY: targetWorldPos.y,
      targetZ: targetWorldPos.z,
      duration: 0.78,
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

  window.addEventListener('pointermove', handlePointerMove, { passive: true });
  window.addEventListener('pointerdown', handlePointerDown, { passive: true });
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
  const lookAtCurrent = new THREE.Vector3(baseTargetX, baseTargetY, baseTargetZ);
  const folioMeshes = folioEntries.map((f) => f.mesh);
  let smoothParallaxX = 0;
  let smoothParallaxY = 0;

  refreshFolioStates();

  const animate = (now: number) => {
    const dt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;
    elapsed += prefersReducedMotion ? dt * 0.25 : dt;

    dotUniforms.uTime.value = elapsed;

    // Gentle parallax damping
    smoothParallaxX = THREE.MathUtils.lerp(smoothParallaxX, parallaxTargetX, 0.06);
    smoothParallaxY = THREE.MathUtils.lerp(smoothParallaxY, parallaxTargetY, 0.06);

    // Subtle rotation of world & plinth
    worldGroup.rotation.y = THREE.MathUtils.lerp(
      worldGroup.rotation.y,
      scrollState.worldRotY,
      0.06
    );
    glassPaneA.rotation.y = -0.32 + Math.sin(elapsed * 0.45) * 0.05;
    glassPaneB.rotation.y = 0.38 - Math.cos(elapsed * 0.4) * 0.05;

    // Raycast dot-matrix floor & 3D story folios
    if (pointerInsideCanvas && !isFlying) {
      raycaster.setFromCamera(pointerNdc, camera);
      if (raycaster.ray.intersectPlane(floorPlane, floorHitPoint)) {
        dotUniforms.uMouse.value.lerp(floorHitPoint, 0.22);
        dotUniforms.uMouseActive.value = THREE.MathUtils.lerp(dotUniforms.uMouseActive.value, 1, 0.14);
      }

      const hits = raycaster.intersectObjects(folioMeshes, false);
      if (hits.length > 0) {
        const hit = hits[0];
        const hitIdx = hit.object.userData.folioIndex as number;
        const entry = folioEntries[hitIdx];
        if (entry && hit.uv) {
          entry.uniforms.uLocalMouse.value.lerp(hit.uv, 0.35);
        }
        if (hoveredIndex !== hitIdx) {
          hoveredIndex = hitIdx;
          canvas.style.cursor = 'pointer';
          if (entry) showTooltipForStory(entry.story, pointerClientX, pointerClientY);
          refreshFolioStates();
        }
      } else if (hoveredIndex !== null) {
        hoveredIndex = null;
        canvas.style.cursor = 'default';
        hideTooltip();
        refreshFolioStates();
      }
    } else {
      dotUniforms.uMouseActive.value = THREE.MathUtils.lerp(dotUniforms.uMouseActive.value, 0, 0.08);
    }

    // Idle ambient breathing + tether alignment + live radar pulse update
    for (let i = 0; i < folioEntries.length; i++) {
      const f = folioEntries[i];
      f.uniforms.uTime.value = elapsed;
      if (f.radarUniforms) f.radarUniforms.uTime.value = elapsed;

      const floatY = f.basePos.y + Math.sin(elapsed * 0.85 + f.phase) * 0.055;
      const floatX = f.basePos.x + Math.cos(elapsed * 0.45 + f.phase) * 0.025;
      const matched = matchesFilter(f.story);
      const zPush = matched && activeCategory !== 'all' ? 0.32 : 0;

      f.mesh.position.x = THREE.MathUtils.lerp(f.mesh.position.x, floatX, 0.08);
      f.mesh.position.y = THREE.MathUtils.lerp(f.mesh.position.y, floatY, 0.08);
      f.mesh.position.z = THREE.MathUtils.lerp(f.mesh.position.z, f.basePos.z + zPush, 0.08);
      f.mesh.lookAt(camera.position.x * 0.35 + centerX * 0.4, f.mesh.position.y, camera.position.z + 2.5);

      const posAttr = f.tetherGeo.getAttribute('position') as THREE.BufferAttribute;
      posAttr.setXYZ(0, f.mesh.position.x, f.mesh.position.y - 0.74, f.mesh.position.z);
      posAttr.setXYZ(1, f.mesh.position.x, FLOOR_Y + 0.02, f.mesh.position.z);
      posAttr.needsUpdate = true;
    }

    if (isFlying) {
      camera.position.set(flightState.camX, flightState.camY, flightState.camZ);
      lookAtCurrent.set(flightState.targetX, flightState.targetY, flightState.targetZ);
      camera.lookAt(lookAtCurrent);
    } else {
      // Combine scroll chapter framing + category preset framing + +-6 deg mouse parallax
      const desiredCamX =
        scrollState.camX + presetState.camOffsetX + smoothParallaxX * 0.75;
      const desiredCamY =
        scrollState.camY + presetState.camOffsetY + smoothParallaxY * 0.42;
      const desiredCamZ = scrollState.camZ + presetState.camOffsetZ;

      camera.position.x = THREE.MathUtils.lerp(camera.position.x, desiredCamX, 0.075);
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, desiredCamY, 0.075);
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, desiredCamZ, 0.075);

      const desiredTargetX =
        scrollState.targetX + presetState.targetOffsetX - smoothParallaxX * 0.18;
      const desiredTargetY =
        scrollState.targetY + presetState.targetOffsetY - smoothParallaxY * 0.1;
      const desiredTargetZ = scrollState.targetZ + presetState.targetOffsetZ;

      lookAtCurrent.x = THREE.MathUtils.lerp(lookAtCurrent.x, desiredTargetX, 0.08);
      lookAtCurrent.y = THREE.MathUtils.lerp(lookAtCurrent.y, desiredTargetY, 0.08);
      lookAtCurrent.z = THREE.MathUtils.lerp(lookAtCurrent.z, desiredTargetZ, 0.08);
      camera.lookAt(lookAtCurrent);
    }

    renderer.render(scene, camera);
    rafId = requestAnimationFrame(animate);
  };

  rafId = requestAnimationFrame(animate);

  return {
    destroy: () => {
      destroyed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('click', handleClick);
      window.removeEventListener('resize', handleResize);
      railClickHandlers.forEach(({ btn, fn }) => btn.removeEventListener('click', fn));
      presetClickHandlers.forEach(({ btn, fn }) => btn.removeEventListener('click', fn));
      recentToggleBtn?.removeEventListener('click', onRecentToggle);
      revealTweens.forEach((tw) => tw.kill());
      gsap.killTweensOf(presetState);
      gsap.killTweensOf(flightState);
      if (lenis) {
        gsap.ticker.remove(tickerFn);
        lenis.destroy();
      }
      timeline.kill();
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
