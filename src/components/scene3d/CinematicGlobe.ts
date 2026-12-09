import * as THREE from 'three';
import type { GlobeLocation } from '../../lib/globeStories';

const RADIUS = 2;

export function mountCinematicGlobe(root: HTMLElement, locations: GlobeLocation[]) {
  const canvas = root.querySelector<HTMLCanvasElement>('#globe-canvas')!;
  const stage = root.querySelector<HTMLElement>('#scene-stage')!;
  const status = root.querySelector<HTMLElement>('#scene-status')!;
  const rotateButton = root.querySelector<HTMLButtonElement>('#rotate-toggle')!;
  const buttons = [...root.querySelectorAll<HTMLButtonElement>('[data-select-location]')];
  const panels = [...root.querySelectorAll<HTMLElement>('[data-location-panel]')];
  const labels = [...root.querySelectorAll<HTMLButtonElement>('[data-map-location]')];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const listeners = new AbortController();
  const { signal } = listeners;
  let selected = Math.max(0, locations.findIndex(group => group.location.countryCode === 'SE'));
  let focusCamera: ((index: number) => void) | undefined;
  let invalidate = () => {};
  let disposed = false;
  const select = (index: number, focus = true) => {
    if (!locations[index]) return;
    selected = index;
    root.dataset.selected = String(index);
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    labels.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    panels.forEach((panel, i) => { panel.hidden = i !== index; });
    if (focus) focusCamera?.(index);
    invalidate();
  };
  buttons.forEach((button, index) => {
    button.disabled = false;
    button.addEventListener('click', () => select(index), { signal });
  });
  labels.forEach((button, index) => button.addEventListener('click', () => {
    select(index);
    root.querySelector('#globe-dispatches')!.scrollIntoView({ behavior: motion.matches ? 'instant' : 'smooth', block: 'start' });
  }, { signal }));
  root.querySelectorAll<HTMLButtonElement>('[data-focus-location]').forEach(button => button.addEventListener('click', () => {
    select(Number(button.dataset.focusLocation));
    stage.scrollIntoView({ behavior: motion.matches ? 'instant' : 'smooth', block: 'center' });
    canvas.focus({ preventScroll: true });
  }, { signal }));
  select(selected, false);
  const fallback = (message: string) => {
    root.dataset.state = 'fallback'; status.textContent = message;
    canvas.tabIndex = -1;
    root.querySelectorAll<HTMLButtonElement>('[data-globe-control]').forEach(button => { button.disabled = true; });
    labels.forEach(label => { label.style.opacity = '0'; label.style.pointerEvents = 'none'; label.tabIndex = -1; label.setAttribute('aria-hidden', 'true'); });
  };
  status.textContent = 'Preparing the Earth…';
  let renderer: THREE.WebGLRenderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: devicePixelRatio < 2, powerPreference: 'low-power' }); }
  catch {
    fallback('A still view is available. Explore the dispatches below.');
    return () => listeners.abort();
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.65));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const world = new THREE.Group();
  scene.add(world);
  const camera = new THREE.PerspectiveCamera(38, 1, .1, 40);
  camera.position.z = 7.1;
  const initialRotation = new THREE.Quaternion().setFromUnitVectors(geographicVector(28, -10), new THREE.Vector3(0, 0, 1));
  world.quaternion.copy(initialRotation);
  const targetRotation = initialRotation.clone();
  const sun = new THREE.Vector3(-.8, .55, .3).normalize();
  const sphere = new THREE.SphereGeometry(RADIUS, 96, 64);
  const textures: THREE.Texture[] = [];
  const textureLoader = new THREE.TextureLoader();
  let ready = false, contextLost = false, inView = true, spinning = false, focused = false;
  let raf = 0, lastFrame = 0, width = 1, height = 1, frameCount = 0, targetDistance = 7.1;
  let pointer: { id: number; x: number; y: number } | null = null;
  const dotGeometry = new THREE.SphereGeometry(.017, 10, 8);
  const dotMaterial = new THREE.MeshBasicMaterial({ color: '#ffbd93' });
  const ringGeometry = new THREE.RingGeometry(.035, .044, 32);
  const ringMaterial = new THREE.MeshBasicMaterial({ color: '#efad8b', transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false });
  const pins = locations.map(group => {
    const { lat, lon } = group.location;
    const mesh = new THREE.Mesh(dotGeometry, dotMaterial);
    mesh.position.copy(geographicVector(lat, lon, RADIUS + .025));
    const normal = mesh.position.clone().normalize();
    world.add(mesh);
    const ring = new THREE.Mesh(ringGeometry, ringMaterial);
    ring.position.copy(geographicVector(lat, lon, RADIUS + .018));
    ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    world.add(ring);
    return { mesh, ring, normal };
  });
  const starPositions: number[] = [];
  let seed = 347;
  const random = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 130; i++) starPositions.push((random() - .5) * 20, (random() - .5) * 14, -5 - random() * 5);
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
  scene.add(new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: '#acc0d3', size: .015, transparent: true, opacity: .45, depthWrite: false })));
  const projected = new THREE.Vector3(), normal = new THREE.Vector3(), direction = new THREE.Vector3();
  const spin = new THREE.Quaternion(), yAxis = new THREE.Vector3(0, 1, 0);
  const homeDistance = () => width < 640 ? 7.65 : 7.1;
  function render(now: number) {
    raf = 0;
    if (disposed || !ready || contextLost || !inView || document.hidden) return;
    const dt = Math.min((now - (lastFrame || now)) / 1000, .05);
    lastFrame = now;
    if (spinning && !pointer && !motion.matches) targetRotation.premultiply(spin.setFromAxisAngle(yAxis, dt * .035));
    const angle = world.quaternion.angleTo(targetRotation);
    const distance = Math.abs(camera.position.z - targetDistance);
    const damping = motion.matches ? 1 : 1 - Math.exp(-5 * dt);
    world.quaternion.slerp(targetRotation, damping);
    camera.position.z += (targetDistance - camera.position.z) * damping;
    world.updateMatrixWorld(true);
    pins.forEach((pin, i) => { pin.ring.visible = i === selected; });
    renderer.render(scene, camera);
    const stageBounds = stage.getBoundingClientRect();
    const copyBounds = root.querySelector('.hero-copy')!.getBoundingClientRect();
    const occupied: { x: number; y: number; w: number }[] = [];
    const order = pins.map((_, i) => i).sort((a, b) => Number(b === selected) - Number(a === selected));
    for (const i of order) {
      const pin = pins[i], label = labels[i];
      pin.mesh.getWorldPosition(projected);
      normal.copy(pin.normal).applyQuaternion(world.quaternion);
      direction.copy(camera.position).sub(projected).normalize();
      const front = normal.dot(direction) > .1;
      projected.project(camera);
      const x = (projected.x * .5 + .5) * width + 10;
      const y = (-projected.y * .5 + .5) * height - 20;
      const w = label.offsetWidth;
      const underCopy = x + stageBounds.left < copyBounds.right && y + stageBounds.top < copyBounds.bottom;
      const crowded = occupied.some(box => x < box.x + box.w + 12 && x + w + 12 > box.x && Math.abs(y - box.y) < 58);
      const visible = front && !underCopy && !crowded && occupied.length < 5 && x > 5 && x + w < width - 5 && y > 10 && y < height - 60;
      label.style.left = `${x}px`; label.style.top = `${y}px`;
      label.style.opacity = visible ? '1' : '0'; label.style.pointerEvents = visible ? 'auto' : 'none';
      label.tabIndex = visible ? 0 : -1; label.setAttribute('aria-hidden', String(!visible));
      if (visible) occupied.push({ x, y, w });
    }
    root.dataset.frames = String(++frameCount);
    root.dataset.drawCalls = String(renderer.info.render.calls);
    root.dataset.spinning = String(spinning);
    root.dataset.cameraDistance = camera.position.z.toFixed(3);
    if (!motion.matches && (angle > .0001 || distance > .0001 || spinning)) invalidate();
  }
  invalidate = () => { if (!raf && !disposed && ready && !contextLost && inView && !document.hidden) raf = requestAnimationFrame(render); };
  const stopRotation = () => { spinning = false; rotateButton.setAttribute('aria-pressed', 'false'); };
  focusCamera = index => {
    stopRotation(); focused = true;
    targetRotation.setFromUnitVectors(pins[index].normal, new THREE.Vector3(.1, .24, .965).normalize());
    targetDistance = homeDistance() - .55;
    status.textContent = `${locations[index].location.label} in focus. The selected dispatches are below.`;
    lastFrame = 0; invalidate();
  };
  function resize() {
    const bounds = stage.getBoundingClientRect();
    width = Math.max(1, bounds.width); height = Math.max(1, bounds.height);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    targetDistance = homeDistance() - (focused ? .55 : 0);
    camera.updateProjectionMatrix(); invalidate();
  }
  const resizeObserver = new ResizeObserver(resize); resizeObserver.observe(stage);
  const observer = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (!inView && raf) { cancelAnimationFrame(raf); raf = 0; }
    else { lastFrame = 0; invalidate(); }
  }, { threshold: .01 }); observer.observe(stage);
  rotateButton.addEventListener('click', () => {
    spinning = !spinning; rotateButton.setAttribute('aria-pressed', String(spinning));
    status.textContent = spinning ? 'Auto-rotation on. Drag to pause.' : 'Auto-rotation paused.';
    lastFrame = 0; invalidate();
  }, { signal });
  root.querySelector('#reset-view')!.addEventListener('click', () => {
    stopRotation(); focused = false; targetRotation.copy(initialRotation); targetDistance = homeDistance();
    status.textContent = 'Drag to explore. Choose a place to follow its reporting.';
    lastFrame = 0; invalidate();
  }, { signal });
  canvas.addEventListener('pointerdown', event => {
    if (!ready || contextLost || event.button !== 0) return;
    stopRotation(); pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId); canvas.focus({ preventScroll: true });
  }, { signal });
  canvas.addEventListener('pointermove', event => {
    if (!pointer || pointer.id !== event.pointerId) return;
    const dx = event.clientX - pointer.x, dy = event.clientY - pointer.y;
    pointer.x = event.clientX; pointer.y = event.clientY;
    targetRotation.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(dy * .004, dx * .004, 0)));
    invalidate();
  }, { signal });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(event, () => { pointer = null; }, { signal });
  canvas.addEventListener('keydown', event => {
    const moves: Record<string, [number, number]> = { ArrowLeft: [0, -.14], ArrowRight: [0, .14], ArrowUp: [-.14, 0], ArrowDown: [.14, 0] };
    if (!moves[event.key]) return;
    event.preventDefault(); stopRotation();
    const [x, y] = moves[event.key];
    targetRotation.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, 0))); invalidate();
  }, { signal });
  motion.addEventListener('change', () => { stopRotation(); rotateButton.disabled = motion.matches || !ready || contextLost; invalidate(); }, { signal });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && raf) { cancelAnimationFrame(raf); raf = 0; }
    else { lastFrame = 0; invalidate(); }
  }, { signal });
  const enable = () => {
    root.dataset.state = 'ready'; canvas.tabIndex = 0;
    root.querySelectorAll<HTMLButtonElement>('[data-globe-control]').forEach(button => { button.disabled = false; });
    rotateButton.disabled = motion.matches;
  };
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault(); contextLost = true; pointer = null;
    cancelAnimationFrame(raf); raf = 0;
    fallback('The 3D view was interrupted. The dispatches remain available below.');
  }, { signal });
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    if (ready) { enable(); status.textContent = 'The 3D view has recovered.'; invalidate(); }
  }, { signal });
  async function load(path: string, color = false) {
    const texture = await textureLoader.loadAsync(path);
    if (disposed) { texture.dispose(); throw new Error('Globe disposed'); }
    if (color) texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
    textures.push(texture); return texture;
  }
  const timeout = setTimeout(() => { if (!ready && !disposed) status.textContent = 'The Earth is taking longer to load. Read the dispatches below.'; }, 8000);
  Promise.all([load('/globe-lab/earth-day.jpg', true), load('/globe-lab/earth-night.jpg', true), load('/globe-lab/earth-clouds.jpg')]).then(([day, night, clouds]) => {
    if (disposed) return;
    world.add(new THREE.Mesh(sphere, new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: earthFragment, uniforms: { uDay: { value: day }, uNight: { value: night }, uSun: { value: sun } } })));
    const cloud = new THREE.Mesh(sphere, new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: cloudFragment, uniforms: { uCloud: { value: clouds }, uSun: { value: sun } }, transparent: true, depthWrite: false }));
    cloud.scale.setScalar(1.005); world.add(cloud);
    const atmosphere = new THREE.Mesh(sphere, new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: atmosphereFragment, uniforms: { uSun: { value: sun } }, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    atmosphere.scale.setScalar(1.025); world.add(atmosphere);
    ready = true; clearTimeout(timeout);
    if (!contextLost) enable();
    status.textContent = motion.matches ? 'Reduced motion on. Drag or use arrow keys to explore.' : 'Drag to explore. Choose a place to follow its reporting.';
    resize();
  }).catch(() => { clearTimeout(timeout); if (!disposed) fallback('The interactive Earth could not load. Explore the dispatches below.'); });
  resize();
  return () => {
    if (disposed) return;
    disposed = true; listeners.abort(); clearTimeout(timeout); cancelAnimationFrame(raf);
    resizeObserver.disconnect(); observer.disconnect();
    const geometries = new Set<THREE.BufferGeometry>([sphere, dotGeometry, ringGeometry]);
    const materials = new Set<THREE.Material>([dotMaterial, ringMaterial]);
    scene.traverse(object => {
      const mesh = object as THREE.Mesh;
      if (mesh.geometry) geometries.add(mesh.geometry);
      if (mesh.material) (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach(material => materials.add(material));
    });
    geometries.forEach(item => item.dispose()); materials.forEach(item => item.dispose()); textures.forEach(item => item.dispose());
    renderer.dispose(); renderer.forceContextLoss();
    root.dataset.disposed = 'true';
  };
}

export function geographicVector(lat: number, lon: number, radius = 1) {
  const phi = THREE.MathUtils.degToRad(90 - lat);
  const theta = THREE.MathUtils.degToRad(lon + 180);
  return new THREE.Vector3(-radius * Math.sin(phi) * Math.cos(theta), radius * Math.cos(phi), radius * Math.sin(phi) * Math.sin(theta));
}

const vertex = /* glsl */`
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vPositionWorld;
  void main() {
    vUv = uv;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vPositionWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;
const earthFragment = /* glsl */`
  uniform sampler2D uDay;
  uniform sampler2D uNight;
  uniform vec3 uSun;
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vPositionWorld;
  void main() {
    vec3 normal = normalize(vNormalWorld);
    vec3 viewDir = normalize(cameraPosition - vPositionWorld);
    float light = dot(normal, uSun);
    float daylight = smoothstep(-0.16, 0.28, light);
    vec3 day = texture2D(uDay, vUv).rgb;
    float luma = dot(day, vec3(0.2126, 0.7152, 0.0722));
    day = mix(vec3(luma), day, 0.65);
    day *= vec3(0.79, 0.92, 1.04) * (0.08 + 1.2 * max(light, 0.0));
    vec3 nightMap = texture2D(uNight, vUv).rgb;
    vec3 night = nightMap * vec3(1.75, 1.3, 0.78) + vec3(0.003, 0.009, 0.018);
    vec3 result = mix(night, day, daylight);
    float ocean = 1.0 - smoothstep(0.02, 0.12, texture2D(uDay, vUv).r);
    vec3 halfDir = normalize(uSun + viewDir);
    float specular = pow(max(dot(normal, halfDir), 0.0), 65.0) * ocean * daylight;
    result += vec3(0.46, 0.6, 0.7) * specular * 0.35;
    float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 3.4);
    result += vec3(0.12, 0.36, 0.57) * fresnel * smoothstep(-0.45, 0.65, light) * 0.65;
    gl_FragColor = vec4(result, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
const cloudFragment = /* glsl */`
  uniform sampler2D uCloud;
  uniform vec3 uSun;
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vPositionWorld;
  void main() {
    float cloud = texture2D(uCloud, vUv).r;
    float light = max(dot(normalize(vNormalWorld), uSun), 0.0);
    gl_FragColor = vec4(vec3(0.65, 0.76, 0.83) * (0.25 + light * 1.1), smoothstep(0.16, 0.86, cloud) * 0.52);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
const atmosphereFragment = /* glsl */`
  uniform vec3 uSun;
  varying vec3 vNormalWorld;
  varying vec3 vPositionWorld;
  void main() {
    vec3 n = normalize(vNormalWorld);
    vec3 viewDir = normalize(cameraPosition - vPositionWorld);
    float edge = pow(1.0 - abs(dot(n, viewDir)), 5.5);
    float sun = smoothstep(-0.7, 0.6, dot(n, uSun));
    gl_FragColor = vec4(vec3(0.18, 0.46, 0.7), edge * sun * 0.47);
    #include <colorspace_fragment>
  }
`;

