import * as THREE from 'three';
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
}

interface SceneCleanupHandle {
  destroy: () => void;
}

let activeHandle: SceneCleanupHandle | null = null;
let lifecycleListenersBound = false;

const PAPER_HEX = 0xf3f0e8;
const FLOOR_Y = -1.58;

const MAGAZINE_VERTEX = `
  uniform float uTime;
  uniform float uPhase;
  uniform float uVelocity;
  uniform float uHover;
  uniform float uFocusFlatten;
  uniform vec2 uLocalMouse;
  varying vec2 vUv;
  varying float vSheen;
  varying vec3 vNormalView;
  varying float vFogDepth;

  void main() {
    vUv = uv;
    vec3 pos = position;

    // Subtle resting archival curvature + velocity-driven flex during spin
    float xNorm = position.x / 1.075;
    float edgeBend = xNorm * xNorm;
    float baseArch = -edgeBend * 0.045 * (1.0 - uFocusFlatten);
    float velFlex = -xNorm * abs(xNorm) * clamp(uVelocity, -2.5, 2.5) * 0.14 * (1.0 - uFocusFlatten);

    // Subtle cursor ripple only on active hovered cover
    float dMouse = length(uv - uLocalMouse);
    float cursorPress = exp(-dMouse * dMouse * 9.0) * uHover * 0.045 * (1.0 - uFocusFlatten);
    float idleBreath = sin(uTime * 0.85 + uPhase) * 0.012 * uv.y * (1.0 - uFocusFlatten);

    pos.z += baseArch + velFlex + cursorPress + idleBreath;
    vSheen = cursorPress * 4.0 + uHover * 0.15;

    // Approximate normal offset for realistic paper shading along flex
    vec3 displacedNormal = normalize(vec3(-xNorm * (clamp(uVelocity, -2.5, 2.5) * 0.25 + 0.08), 0.0, 1.0));
    vNormalView = normalize(normalMatrix * displacedNormal);

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    vFogDepth = -mvPosition.z;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const MAGAZINE_FRAGMENT = `
  uniform sampler2D uMap;
  uniform float uDim;
  uniform float uGlobalOpacity;
  uniform vec3 uFogColor;
  uniform vec3 uFogColorSrgb;
  uniform float uFogDensity;
  varying vec2 vUv;
  varying float vSheen;
  varying vec3 vNormalView;
  varying float vFogDepth;

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    vec3 color = tex.rgb;

    // Soft studio key lighting across paper flex
    vec3 lightDir = normalize(vec3(0.35, 0.72, 0.92));
    float ndl = dot(normalize(vNormalView), lightDir);
    float diffuse = 0.90 + 0.12 * clamp(ndl, 0.0, 1.0);
    color *= diffuse;

    // Gentle matte paper highlight near cursor tilt
    color += vec3(0.025, 0.022, 0.018) * vSheen;

    // Subtle recession tint in linear space for flanking covers
    color = mix(color, uFogColor, clamp(uDim, 0.0, 0.58));

    gl_FragColor = vec4(color, tex.a * uGlobalOpacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>

    // Exact sRGB FogExp2 matching Three.js official fog stage so distant edges vanish into #F3F0E8
    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, uFogColorSrgb, clamp(fogFactor, 0.0, 1.0));
  }
`;

function resolveCanvasFonts(): { serif: string; mono: string } {
  const h1El = document.querySelector('h1');
  const monoEl = document.querySelector('.font-mono-code');
  const serif = h1El ? getComputedStyle(h1El).fontFamily : '"Times New Roman", serif';
  const mono = monoEl ? getComputedStyle(monoEl).fontFamily : '"Courier New", monospace';
  return { serif, mono };
}

function drawMagazineCoverCanvas(
  canvas: HTMLCanvasElement,
  story: SceneStory,
  rankIndex: number,
  photo: HTMLImageElement | null
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const { serif, mono } = resolveCanvasFonts();
  const w = canvas.width;
  const h = canvas.height;

  // Crisp Swiss ivory editorial sheet (#FAF8F3)
  ctx.fillStyle = '#FAF8F3';
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural outer hairline
  ctx.strokeStyle = 'rgba(18, 18, 18, 0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, w - 40, h - 40);

  // Top heavy masthead rule
  ctx.fillStyle = '#121212';
  ctx.fillRect(36, 40, w - 72, 3);

  // Category & issue number metadata bar
  ctx.font = `700 18px ${mono}`;
  ctx.fillStyle = '#B83B24';
  ctx.fillText(story.categoryLabel.toUpperCase(), 36, 76);

  ctx.fillStyle = '#52504A';
  ctx.textAlign = 'right';
  ctx.fillText(
    `NO. ${String(rankIndex + 1).padStart(2, '0')} · ${story.publishedLabel.toUpperCase()}`,
    w - 36,
    76
  );
  ctx.textAlign = 'left';

  ctx.fillStyle = 'rgba(18, 18, 18, 0.16)';
  ctx.fillRect(36, 92, w - 72, 1.5);

  // Upper 52% crisp photography window
  const frameX = 36;
  const frameY = 112;
  const frameW = w - 72;
  const frameH = 468;

  ctx.fillStyle = '#EAE6DC';
  ctx.fillRect(frameX, frameY, frameW, frameH);

  if (photo && photo.complete && photo.naturalWidth > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(frameX, frameY, frameW, frameH);
    ctx.clip();

    const scale = Math.max(frameW / photo.naturalWidth, frameH / photo.naturalHeight);
    const drawW = photo.naturalWidth * scale;
    const drawH = photo.naturalHeight * scale;
    const drawX = frameX + (frameW - drawW) / 2;
    const drawY = frameY + (frameH - drawH) / 2;
    ctx.drawImage(photo, drawX, drawY, drawW, drawH);

    // Whisper-light matte print vignette along photo edges
    const edgeGrad = ctx.createLinearGradient(0, frameY, 0, frameY + frameH);
    edgeGrad.addColorStop(0, 'rgba(18, 18, 18, 0.04)');
    edgeGrad.addColorStop(0.82, 'rgba(18, 18, 18, 0)');
    edgeGrad.addColorStop(1, 'rgba(18, 18, 18, 0.14)');
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(frameX, frameY, frameW, frameH);
    ctx.restore();
  } else {
    // Editorial stone grid placeholder until image finishes decoding
    ctx.strokeStyle = 'rgba(18, 18, 18, 0.1)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(frameX, frameY);
    ctx.lineTo(frameX + frameW, frameY + frameH);
    ctx.moveTo(frameX + frameW, frameY);
    ctx.lineTo(frameX, frameY + frameH);
    ctx.stroke();
  }

  ctx.strokeStyle = '#121212';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(frameX, frameY, frameW, frameH);

  // Editorial Serif Headline
  ctx.fillStyle = '#121212';
  ctx.font = `600 40px ${serif}`;
  const words = story.title.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  const maxTextW = w - 76;

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width > maxTextW && current) {
      lines.push(current);
      current = word;
      if (lines.length >= 4) break;
    } else {
      current = candidate;
    }
  }
  if (current && lines.length < 4) {
    lines.push(current);
  }

  let yCursor = 634;
  for (const line of lines) {
    ctx.fillText(line, 36, yCursor);
    yCursor += 52;
  }

  // Footer masthead rule & source
  ctx.fillStyle = '#121212';
  ctx.fillRect(36, h - 78, w - 72, 2);

  ctx.font = `700 16px ${mono}`;
  ctx.fillStyle = '#121212';
  ctx.fillText(
    `${story.source.slice(0, 22).toUpperCase()} · ${story.readingTime} PHÚT`,
    36,
    h - 46
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#B83B24';
  ctx.fillText('ĐỌC BÀI ↗', w - 36, h - 46);
  ctx.textAlign = 'left';
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(22, 19, 15, 0.24)');
    grad.addColorStop(0.55, 'rgba(22, 19, 15, 0.09)');
    grad.addColorStop(1, 'rgba(22, 19, 15, 0.0)');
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
        return parsed.slice(0, 8);
      }
    } catch {
      // Fallback below
    }
  }
  return [
    {
      slug: 'kien-truc-islands-astro',
      title: 'Kiến trúc Islands & Tòa soạn Kỹ thuật số Hiện đại',
      excerpt: 'Tối ưu JavaScript theo từng vùng tương tác.',
      category: 'technology',
      categoryLabel: 'Công nghệ',
      source: 'AstraPress Editorial',
      publishedLabel: 'Hôm nay',
      localCover: '/editorial-covers/islands-arch.svg',
      readingTime: 4,
      isRecent: true,
    },
  ];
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
  textures: THREE.Texture[]
) {
  scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
      obj.geometry?.dispose();
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of materials) {
        mat?.dispose();
      }
    }
  });
  textures.forEach((tex) => tex.dispose());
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
  scene.fog = new THREE.FogExp2(PAPER_HEX, 0.042);

  const isDesktop = window.innerWidth >= 1024;
  const stageCenterX = isDesktop ? 1.55 : 0;

  const camera = new THREE.PerspectiveCamera(
    40,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.1,
    60
  );
  const baseCamX = isDesktop ? 0.15 : 0;
  const baseCamY = 0.22;
  const baseCamZ = isDesktop ? 6.6 : 7.8;
  camera.position.set(baseCamX, baseCamY, baseCamZ);

  const baseLookAt = new THREE.Vector3(stageCenterX - (isDesktop ? 0.35 : 0), 0.02, 0.35);

  const stories = parseSceneStories();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const createdTextures: THREE.Texture[] = [];

  const shadowTex = createContactShadowTexture();
  createdTextures.push(shadowTex);

  // Subtle architectural studio arc rail along floor plane
  const arcPoints: THREE.Vector3[] = [];
  for (let i = 0; i <= 64; i++) {
    const t = (i / 64) * 7.0 - 3.5;
    arcPoints.push(
      new THREE.Vector3(stageCenterX + t * 2.52, FLOOR_Y - 0.01, 1.55 - Math.pow(Math.abs(t), 1.32) * 0.95)
    );
  }
  const railGeo = new THREE.BufferGeometry().setFromPoints(arcPoints);
  const railMat = new THREE.LineBasicMaterial({
    color: 0x121212,
    transparent: true,
    opacity: 0.14,
  });
  const railLine = new THREE.Line(railGeo, railMat);
  scene.add(railLine);

  interface CoverEntry {
    index: number;
    story: SceneStory;
    mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
    shadowMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
    shadowMat: THREE.MeshBasicMaterial;
    canvasEl: HTMLCanvasElement;
    texture: THREE.CanvasTexture;
    photoEl: HTMLImageElement | null;
    uniforms: {
      uTime: { value: number };
      uPhase: { value: number };
      uVelocity: { value: number };
      uHover: { value: number };
      uFocusFlatten: { value: number };
      uDim: { value: number };
      uGlobalOpacity: { value: number };
      uLocalMouse: { value: THREE.Vector2 };
      uMap: { value: THREE.Texture };
      uFogColor: { value: THREE.Color };
      uFogColorSrgb: { value: THREE.Vector3 };
      uFogDensity: { value: number };
    };
  }

  const plateGeo = new THREE.PlaneGeometry(2.15, 2.75, 36, 36);
  const shadowGeo = new THREE.PlaneGeometry(2.55, 1.35);
  shadowGeo.rotateX(-Math.PI / 2);

  let destroyed = false;
  const coverEntries: CoverEntry[] = [];
  const fogLinearColor = new THREE.Color(PAPER_HEX);
  const fogSrgbVec = new THREE.Vector3(243 / 255, 240 / 255, 232 / 255);

  stories.forEach((story, idx) => {
    const coverCanvas = document.createElement('canvas');
    coverCanvas.width = 768;
    coverCanvas.height = 960;
    drawMagazineCoverCanvas(coverCanvas, story, idx, null);

    const texture = new THREE.CanvasTexture(coverCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(8, maxAniso);
    texture.needsUpdate = true;
    createdTextures.push(texture);

    const uniforms = {
      uTime: { value: 0 },
      uPhase: { value: idx * 1.1 },
      uVelocity: { value: 0 },
      uHover: { value: 0 },
      uFocusFlatten: { value: 0 },
      uDim: { value: 0 },
      uGlobalOpacity: { value: 1 },
      uLocalMouse: { value: new THREE.Vector2(0.5, 0.5) },
      uMap: { value: texture },
      uFogColor: { value: fogLinearColor },
      uFogColorSrgb: { value: fogSrgbVec },
      uFogDensity: { value: 0.042 },
    };

    const mat = new THREE.ShaderMaterial({
      vertexShader: MAGAZINE_VERTEX,
      fragmentShader: MAGAZINE_FRAGMENT,
      uniforms,
      side: THREE.DoubleSide,
      transparent: true,
      toneMapped: true,
    });

    const mesh = new THREE.Mesh(plateGeo, mat);
    mesh.userData.coverIdx = idx;
    scene.add(mesh);

    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.position.y = FLOOR_Y;
    scene.add(shadowMesh);

    const entry: CoverEntry = {
      index: idx,
      story,
      mesh,
      shadowMesh,
      shadowMat,
      canvasEl: coverCanvas,
      texture,
      photoEl: null,
      uniforms,
    };
    coverEntries.push(entry);

    // Load cached same-origin cover photograph asynchronously with zero CORS risk
    const img = new Image();
    img.onload = () => {
      if (destroyed) return;
      entry.photoEl = img;
      drawMagazineCoverCanvas(entry.canvasEl, entry.story, entry.index, img);
      entry.texture.needsUpdate = true;
    };
    img.src = story.localCover;
  });

  document.fonts?.ready.then(() => {
    if (destroyed) return;
    coverEntries.forEach((entry) => {
      drawMagazineCoverCanvas(entry.canvasEl, entry.story, entry.index, entry.photoEl);
      entry.texture.needsUpdate = true;
    });
  });

  // Synchronize HTML Active Story Dock
  const dockIndexEl = document.getElementById('dock-index');
  const dockCatEl = document.getElementById('dock-category');
  const dockDateEl = document.getElementById('dock-date');
  const dockTitleEl = document.getElementById('dock-title');
  const dockSourceEl = document.getElementById('dock-source');
  const dockTimeEl = document.getElementById('dock-reading-time');
  const dockLinkEl = document.getElementById('dock-link') as HTMLAnchorElement | null;

  let visibleEntries: CoverEntry[] = [...coverEntries];
  let currentIndex = 0;
  let targetIndex = 0;
  let lastDockedKey = '';

  const syncDockFromActive = () => {
    if (visibleEntries.length === 0) return;
    const rank = THREE.MathUtils.clamp(Math.round(targetIndex), 0, visibleEntries.length - 1);
    const active = visibleEntries[rank];
    if (!active) return;

    const dockKey = `${rank}/${visibleEntries.length}:${active.story.slug}`;
    if (dockKey === lastDockedKey) return;
    lastDockedKey = dockKey;

    if (dockIndexEl) {
      dockIndexEl.textContent = `${String(rank + 1).padStart(2, '0')} / ${String(
        visibleEntries.length
      ).padStart(2, '0')}`;
    }
    if (dockCatEl) dockCatEl.textContent = active.story.categoryLabel;
    if (dockDateEl) dockDateEl.textContent = active.story.publishedLabel;
    if (dockTitleEl) dockTitleEl.textContent = active.story.title;
    if (dockSourceEl) dockSourceEl.textContent = active.story.source;
    if (dockTimeEl) dockTimeEl.textContent = `${active.story.readingTime} phút đọc`;
    if (dockLinkEl) dockLinkEl.href = `/article/${active.story.slug}`;
  };

  const applyCategoryFilter = (catSlug: string) => {
    visibleEntries =
      catSlug === 'all'
        ? [...coverEntries]
        : coverEntries.filter((e) => e.story.category === catSlug);

    if (visibleEntries.length === 0) {
      visibleEntries = [...coverEntries];
    }

    const visibleSet = new Set(visibleEntries.map((e) => e.index));
    coverEntries.forEach((entry) => {
      const show = visibleSet.has(entry.index);
      entry.mesh.visible = show;
      entry.shadowMesh.visible = show;
    });

    targetIndex = 0;
    currentIndex = Math.min(currentIndex, visibleEntries.length - 1);
    lastDockedKey = '';
    syncDockFromActive();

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
  const filterClickHandlers: Array<{ btn: HTMLButtonElement; fn: () => void }> = [];
  filterButtons.forEach((btn) => {
    const fn = () => {
      applyCategoryFilter(btn.dataset.galleryFilter || 'all');
    };
    btn.addEventListener('click', fn);
    filterClickHandlers.push({ btn, fn });
  });

  const stepGallery = (dir: number) => {
    if (visibleEntries.length === 0) return;
    targetIndex = THREE.MathUtils.clamp(
      Math.round(targetIndex) + dir,
      0,
      visibleEntries.length - 1
    );
    syncDockFromActive();
  };

  const prevBtn = document.getElementById('gallery-prev');
  const nextBtn = document.getElementById('gallery-next');
  const onPrevClick = () => stepGallery(-1);
  const onNextClick = () => stepGallery(1);
  prevBtn?.addEventListener('click', onPrevClick);
  nextBtn?.addEventListener('click', onNextClick);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.key === 'ArrowLeft') stepGallery(-1);
    if (e.key === 'ArrowRight') stepGallery(1);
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

  const chapterWrapper = document.getElementById('scrolly-chapters');
  const scrollTimeline = gsap.timeline({
    scrollTrigger: chapterWrapper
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

  // Interaction State: Drag-to-Spin + Hover Tilt + Smart Click-to-Zoom
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2(99, 99);
  let pointerInsideCanvas = false;
  let hoveredCoverIdx: number | null = null;
  let hoverTiltTargetX = 0;
  let hoverTiltTargetY = 0;
  let hoverTiltX = 0;
  let hoverTiltY = 0;
  let smoothParallaxX = 0;
  let smoothParallaxY = 0;
  let parallaxTargetX = 0;
  let parallaxTargetY = 0;

  let isDragging = false;
  let dragStartX = 0;
  let dragLastX = 0;
  let dragMoved = 0;
  let dragVelocity = 0;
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
    dragLastX = e.clientX;
    dragMoved = 0;
    dragVelocity = 0;
    canvas.style.cursor = 'grabbing';
  };

  const handlePointerMove = (e: PointerEvent) => {
    const normX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const normY = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
    parallaxTargetX = normX;
    parallaxTargetY = normY;

    if (isDragging) {
      const dx = e.clientX - dragLastX;
      dragLastX = e.clientX;
      dragMoved = Math.max(dragMoved, Math.abs(e.clientX - dragStartX));

      const maxIdx = Math.max(0, visibleEntries.length - 1);
      const deltaIdx = -dx * 0.0052;
      targetIndex = THREE.MathUtils.clamp(targetIndex + deltaIdx, -0.3, maxIdx + 0.3);
      dragVelocity = THREE.MathUtils.clamp(deltaIdx * 16, -3.2, 3.2);
      syncDockFromActive();
      return;
    }

    if (isUiTarget(e.target) || isFlying) {
      pointerInsideCanvas = false;
      hoveredCoverIdx = null;
      hoverTiltTargetX = 0;
      hoverTiltTargetY = 0;
      canvas.style.cursor = 'default';
      return;
    }

    pointerInsideCanvas = true;
    pointerNdc.set(normX, normY);
  };

  const handlePointerUp = () => {
    if (!isDragging) return;
    isDragging = false;
    const maxIdx = Math.max(0, visibleEntries.length - 1);
    const projected = THREE.MathUtils.clamp(targetIndex + dragVelocity * 0.16, 0, maxIdx);
    targetIndex = Math.round(projected);
    syncDockFromActive();
    canvas.style.cursor = hoveredCoverIdx !== null ? 'pointer' : 'grab';
  };

  const handleClick = (e: MouseEvent) => {
    if (isFlying || isUiTarget(e.target) || dragMoved > 8) return;
    if (visibleEntries.length === 0) return;

    const clickNdc = new THREE.Vector2(
      (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1,
      -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1
    );
    raycaster.setFromCamera(clickNdc, camera);
    const hits = raycaster.intersectObjects(
      visibleEntries.map((v) => v.mesh),
      false
    );
    if (hits.length === 0) return;

    const hitCoverIdx = hits[0].object.userData.coverIdx as number;
    const clickedRank = visibleEntries.findIndex((v) => v.index === hitCoverIdx);
    if (clickedRank === -1) return;

    const activeRank = THREE.MathUtils.clamp(Math.round(targetIndex), 0, visibleEntries.length - 1);
    if (clickedRank !== activeRank) {
      // Side cover clicked: glide smoothly into center focus
      targetIndex = clickedRank;
      syncDockFromActive();
      return;
    }

    // Active center cover clicked: zoom smoothly into the magazine then View Transition
    const chosen = visibleEntries[clickedRank];
    isFlying = true;
    canvas.style.cursor = 'wait';

    gsap.to(chosen.uniforms.uFocusFlatten, {
      value: 1,
      duration: 0.45,
      ease: 'power2.out',
    });

    const destWorld = new THREE.Vector3();
    chosen.mesh.getWorldPosition(destWorld);

    flightState.camX = camera.position.x;
    flightState.camY = camera.position.y;
    flightState.camZ = camera.position.z;
    flightState.targetX = lookAtCurrent.x;
    flightState.targetY = lookAtCurrent.y;
    flightState.targetZ = lookAtCurrent.z;

    gsap.to(flightState, {
      camX: destWorld.x,
      camY: destWorld.y,
      camZ: destWorld.z + 2.45,
      targetX: destWorld.x,
      targetY: destWorld.y,
      targetZ: destWorld.z,
      duration: 0.62,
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
  let smoothVelocity = 0;
  const lookAtCurrent = baseLookAt.clone();

  const animate = (now: number) => {
    const dt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;
    elapsed += prefersReducedMotion ? dt * 0.25 : dt;

    const prevIndex = currentIndex;
    currentIndex = THREE.MathUtils.lerp(currentIndex, targetIndex, isDragging ? 0.26 : 0.11);
    const instantVel = (currentIndex - prevIndex) / Math.max(0.008, dt);
    smoothVelocity = THREE.MathUtils.lerp(smoothVelocity, instantVel, 0.18);

    smoothParallaxX = THREE.MathUtils.lerp(smoothParallaxX, parallaxTargetX, 0.06);
    smoothParallaxY = THREE.MathUtils.lerp(smoothParallaxY, parallaxTargetY, 0.06);

    // Raycast visible covers for hover tilt + pointer feedback
    if (pointerInsideCanvas && !isDragging && !isFlying && visibleEntries.length > 0) {
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(
        visibleEntries.map((v) => v.mesh),
        false
      );
      if (hits.length > 0) {
        const hit = hits[0];
        const hitIdx = hit.object.userData.coverIdx as number;
        hoveredCoverIdx = hitIdx;
        canvas.style.cursor = 'pointer';

        const activeRank = THREE.MathUtils.clamp(Math.round(targetIndex), 0, visibleEntries.length - 1);
        const activeEntry = visibleEntries[activeRank];
        if (activeEntry && activeEntry.index === hitIdx && hit.uv) {
          activeEntry.uniforms.uLocalMouse.value.lerp(hit.uv, 0.35);
          hoverTiltTargetY = (hit.uv.x - 0.5) * 0.22;
          hoverTiltTargetX = -(hit.uv.y - 0.5) * 0.18;
        } else {
          hoverTiltTargetX = 0;
          hoverTiltTargetY = 0;
        }
      } else {
        hoveredCoverIdx = null;
        hoverTiltTargetX = 0;
        hoverTiltTargetY = 0;
        canvas.style.cursor = 'grab';
      }
    }

    hoverTiltX = THREE.MathUtils.lerp(hoverTiltX, hoverTiltTargetX, 0.12);
    hoverTiltY = THREE.MathUtils.lerp(hoverTiltY, hoverTiltTargetY, 0.12);

    const galleryOpacity = THREE.MathUtils.clamp(1.0 - scrollState.pullback * 0.82, 0.18, 1.0);
    railMat.opacity = 0.14 * galleryOpacity;

    // Position all visible curved covers along guaranteed non-overlapping arc
    visibleEntries.forEach((entry, rank) => {
      const delta = rank - currentIndex;
      const absDelta = Math.abs(delta);
      const isHovered = hoveredCoverIdx === entry.index;
      const isCenter = absDelta < 0.45;
      const hoverLift = isHovered ? 0.08 : 0;

      const x = stageCenterX + delta * 2.52;
      const z = 1.55 - Math.pow(absDelta, 1.32) * 0.95;
      const y = 0.08 + Math.sin(elapsed * 0.9 + rank * 1.1) * 0.032 + hoverLift;
      const rotY = -delta * 0.23 + (isCenter ? hoverTiltY : 0);
      const rotX = isCenter ? hoverTiltX : 0;
      const scale = THREE.MathUtils.clamp(1.0 - absDelta * 0.11, 0.72, 1.0);

      entry.mesh.position.set(x, y, z);
      entry.mesh.rotation.set(rotX, rotY, 0);
      entry.mesh.scale.setScalar(scale);

      entry.uniforms.uTime.value = elapsed;
      entry.uniforms.uVelocity.value = smoothVelocity;
      entry.uniforms.uHover.value = THREE.MathUtils.lerp(
        entry.uniforms.uHover.value,
        isHovered && isCenter ? 1 : 0,
        0.15
      );
      entry.uniforms.uDim.value = THREE.MathUtils.lerp(
        entry.uniforms.uDim.value,
        isCenter ? 0 : Math.min(0.45, absDelta * 0.18),
        0.12
      );
      entry.uniforms.uGlobalOpacity.value = isFlying
        ? isCenter
          ? 1
          : 0.25
        : galleryOpacity;

      // Ground contact shadow right under plate
      entry.shadowMesh.position.set(x, FLOOR_Y, z);
      entry.shadowMesh.scale.set(scale * (1 + hoverLift * 1.1), 1, scale * (1 + hoverLift * 0.6));
      entry.shadowMat.opacity =
        THREE.MathUtils.clamp(0.85 - absDelta * 0.22 - hoverLift * 1.6, 0.12, 0.85) *
        galleryOpacity;
    });

    if (isFlying) {
      camera.position.set(flightState.camX, flightState.camY, flightState.camZ);
      lookAtCurrent.set(flightState.targetX, flightState.targetY, flightState.targetZ);
      camera.lookAt(lookAtCurrent);
    } else {
      const pullZ = scrollState.pullback * 2.8;
      const pullY = scrollState.pullback * 0.45;
      const desiredCamX = baseCamX + smoothParallaxX * 0.28;
      const desiredCamY = baseCamY + pullY + smoothParallaxY * 0.18;
      const desiredCamZ = baseCamZ + pullZ;

      camera.position.x = THREE.MathUtils.lerp(camera.position.x, desiredCamX, 0.08);
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, desiredCamY, 0.08);
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, desiredCamZ, 0.08);

      lookAtCurrent.x = THREE.MathUtils.lerp(
        lookAtCurrent.x,
        baseLookAt.x - smoothParallaxX * 0.1,
        0.08
      );
      lookAtCurrent.y = THREE.MathUtils.lerp(
        lookAtCurrent.y,
        baseLookAt.y - smoothParallaxY * 0.06,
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
      destroyed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('click', handleClick);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', handleResize);
      prevBtn?.removeEventListener('click', onPrevClick);
      nextBtn?.removeEventListener('click', onNextClick);
      railClickHandlers.forEach(({ btn, fn }) => btn.removeEventListener('click', fn));
      filterClickHandlers.forEach(({ btn, fn }) => btn.removeEventListener('click', fn));
      revealTweens.forEach((tw) => tw.kill());
      gsap.killTweensOf(flightState);
      if (lenis) {
        gsap.ticker.remove(tickerFn);
        lenis.destroy();
      }
      scrollTimeline.kill();
      ScrollTrigger.getAll().forEach((trigger) => trigger.kill());
      disposeSceneResources(scene, renderer, createdTextures);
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
