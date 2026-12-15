import * as THREE from 'three';
import type { GlobeLocation } from '../../lib/globeStories';
import { pickNearbyCities } from '../../lib/globePinPicking';
import { placeMapLabel, type LabelBox } from '../../lib/globeLabelPlacement';

const RADIUS = 2;
const PIN_HIT_RADIUS = 22;
const DRAG_THRESHOLD = 4;
const DRAG_SPEED = 0.0045;
const LABEL_HALF_HEIGHT = 22;
const MAX_INERTIA = 7;
const SUN_FOLLOW_RATE = 6;
const MAX_SUN_DEGREES_PER_SECOND = 120;
// Tạm tắt chọn thành phố xung quanh theo góp ý UX; giữ mã để có thể bật lại.
const NEARBY_CITY_PICKER_ENABLED = false;

interface Flight {
  from: THREE.Quaternion;
  to: THREE.Quaternion;
  start: number;
  duration: number;
  arc: number;
  traceOnArrive: boolean;
}

interface PinScreen {
  x: number;
  y: number;
  front: boolean;
  visible: boolean;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export function mountCinematicGlobe(root: HTMLElement, locations: GlobeLocation[], showFocusedStory: (slug: string) => void) {
  const canvas = root.querySelector<HTMLCanvasElement>('#globe-canvas')!;
  const stage = root.querySelector<HTMLElement>('#scene-stage')!;
  const status = root.querySelector<HTMLElement>('#scene-status')!;
  const tourButton = root.querySelector<HTMLButtonElement>('#tour-toggle')!;
  const exploreButton = root.querySelector<HTMLButtonElement>('#explore-toggle')!;
  const exploreTools = root.querySelector<HTMLElement>('#explore-tools')!;
  const hourInput = root.querySelector<HTMLInputElement>('#solar-hour')!;
  const timeOutput = root.querySelector<HTMLOutputElement>('#solar-time')!;
  const labels = [...root.querySelectorAll<HTMLButtonElement>('[data-map-location]')];
  const labelLeaders = [...root.querySelectorAll<SVGPathElement>('[data-map-leader]')];
  const labelPlacements: (string | undefined)[] = labels.map(() => undefined);
  const cityNames = labels.map(label => label.querySelector('[data-map-city]')!.textContent!);
  const trace = root.querySelector<SVGPathElement>('[data-trace]')!;
  const heroCopy = root.querySelector<HTMLElement>('.hero-copy')!;
  const picker = root.querySelector<HTMLElement>('#pin-picker')!;
  const pickerOptions = picker.querySelector<HTMLElement>('[data-pin-picker-options]')!;
  let pickerTrigger: HTMLElement | null = null;
  const isCity = (index: number) => locations[index].location.precision !== 'country';
  const closePicker = (restoreFocus = false) => {
    picker.hidden = true;
    delete heroCopy.dataset.pickerOpen;
    delete root.dataset.choosing;
    if (restoreFocus && pickerTrigger?.isConnected) pickerTrigger.focus({ preventScroll: true });
  };
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 760px)');
  const listeners = new AbortController();
  const { signal } = listeners;

  let selected = Math.max(0, Number(root.dataset.selected) || 0);
  let hoveredPin = -1;
  let invalidate = () => {};
  let disposed = false;

  const fallback = (message: string) => {
    closePicker();
    root.dataset.state = 'fallback';
    status.textContent = message;
    canvas.tabIndex = -1;
    root.querySelectorAll<HTMLButtonElement>('[data-globe-control]').forEach(button => {
      button.disabled = true;
    });
    labels.forEach(label => {
      label.style.opacity = '0';
      label.tabIndex = -1;
      label.setAttribute('aria-hidden', 'true');
    });
    labelLeaders.forEach(line => { line.style.opacity = '0'; });
  };

  status.textContent = 'Preparing the Earth…';
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: devicePixelRatio < 2,
      powerPreference: 'high-performance',
    });
  } catch {
    fallback('A still view is available. Explore the dispatches below.');
    return () => listeners.abort();
  }

  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const world = new THREE.Group();
  scene.add(world);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 40);
  const targetRotation = world.quaternion.clone();
  const editionSun = new THREE.Vector3(-0.8, 0.55, 0.3).normalize();
  const sun = editionSun.clone();
  let exploring = false;
  let targetSolarLongitude = 0;
  let displayedSolarLongitude = 0;
  const sphere = new THREE.SphereGeometry(RADIUS, 96, 64);
  const textures: THREE.Texture[] = [];
  const textureLoader = new THREE.TextureLoader();

  let ready = false;
  let contextLost = false;
  let inView = true;
  let touring = false;
  let tourTimer: ReturnType<typeof setTimeout> | undefined;
  let focusTarget: number | null = null;
  let pendingSlug: string | null = null;
  // Open the demo with Tokyo → Hanoi when available, then visit the rest of the edition.
  const activeLocations = new Set<number>(JSON.parse(root.dataset.activeLocations ?? JSON.stringify(locations.map((_, index) => index))));
  let stops = locations.map((_, index) => index).filter(index => activeLocations.has(index) && isCity(index));
  const hanoi = stops.find(index => locations[index].location.label.split(',')[0] === 'Hanoi');
  const tokyo = stops.find(index => locations[index].location.label.split(',')[0] === 'Tokyo');
  if (hanoi !== undefined && tokyo !== undefined) {
    stops.splice(stops.indexOf(hanoi), 1);
    stops.splice(stops.indexOf(tokyo) + 1, 0, hanoi);
  }
  let raf = 0;
  let lastFrame = 0;
  let width = 1;
  let height = 1;
  let baseDistance = 8.1;
  let frameCount = 0;
  let flight: Flight | null = null;
  let cloudFade: { material: THREE.ShaderMaterial; start: number } | null = null;
  let pointer: { id: number; x: number; y: number; startX: number; startY: number; moved: boolean } | null = null;
  let pendingTap: { x: number; y: number } | null = null;
  let inertia = false;
  const velocity = { pitch: 0, yaw: 0 };
  let lastMoveTime = 0;

  const dotGeometry = new THREE.SphereGeometry(0.016, 12, 8);
  const dotMaterial = new THREE.MeshBasicMaterial({ color: '#f1d3b4' });
  const mutedDotMaterial = new THREE.MeshBasicMaterial({ color: '#7f939f', transparent: true, opacity: 0.58 });
  const activeDotMaterial = new THREE.MeshBasicMaterial({ color: '#ffdcc4' });
  const ringGeometry = new THREE.RingGeometry(0.034, 0.044, 32);
  const ringMaterial = new THREE.MeshBasicMaterial({
    color: '#f2b391',
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const hoverRingMaterial = new THREE.MeshBasicMaterial({
    color: '#f2b391',
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const outlineMaterial = new THREE.MeshBasicMaterial({ color: '#07121c', side: THREE.DoubleSide, depthWrite: false });

  const zAxis = new THREE.Vector3(0, 0, 1);
  const pins = locations.map(group => {
    const { lat, lon } = group.location;
    const mesh = new THREE.Mesh(dotGeometry, dotMaterial);
    mesh.position.copy(geographicVector(lat, lon, RADIUS + 0.028));
    const normal = mesh.position.clone().normalize();
    world.add(mesh);

    const ring = new THREE.Mesh(ringGeometry, ringMaterial);
    ring.position.copy(geographicVector(lat, lon, RADIUS + 0.02));
    ring.quaternion.setFromUnitVectors(zAxis, normal);
    world.add(ring);

    const hoverRing = new THREE.Mesh(ringGeometry, hoverRingMaterial);
    hoverRing.position.copy(geographicVector(lat, lon, RADIUS + 0.019));
    hoverRing.quaternion.setFromUnitVectors(zAxis, normal);
    hoverRing.scale.setScalar(1.18);
    hoverRing.visible = false;
    world.add(hoverRing);

    return { mesh, ring, hoverRing, normal };
  });

  const pinScreen: PinScreen[] = locations.map(() => ({ x: -9999, y: -9999, front: false, visible: false, left: 0, right: 0, top: 0, bottom: 0 }));
  const labelVisible: (boolean | undefined)[] = labels.map(() => undefined);
  let labelWidths = labels.map(() => 0);
  let labelsDirty = true;
  const measureLabels = () => {
    labelWidths = labels.map(label => label.offsetWidth);
    labelsDirty = false;
  };

  const starPositions: number[] = [];
  let seed = 347;
  const random = () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 140; i++) {
    starPositions.push((random() - 0.5) * 24, (random() - 0.5) * 16, -6 - random() * 6);
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
  scene.add(
    new THREE.Points(
      starGeometry,
      new THREE.PointsMaterial({ color: '#acc0d3', size: 0.018, transparent: true, opacity: 0.45, depthWrite: false }),
    ),
  );

  const projected = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const yAxis = new THREE.Vector3(0, 1, 0);
  const tmpQuat = new THREE.Quaternion();
  const tmpEuler = new THREE.Euler();

  /** Queue a screen-space rotation onto targetRotation so render() filters mouse ticks into smooth motion. */
  function queueRotation(pitch: number, yaw: number) {
    tmpQuat.setFromEuler(tmpEuler.set(pitch, yaw, 0));
    targetRotation.premultiply(tmpQuat);
  }

  let tracePending = !root.dataset.opened && !new URL(location.href).searchParams.has('dispatch');
  let traceTimer: ReturnType<typeof setTimeout> | undefined;

  function clearTrace() {
    tracePending = false;
    clearTimeout(traceTimer);
    delete root.dataset.opening;
  }

  function triggerTrace() {
    if (mobile.matches || motion.matches) return;
    clearTimeout(traceTimer);
    delete root.dataset.opening;
    tracePending = true;
    invalidate();
  }

  function updateTrace(pinX: number, pinY: number) {
    if (mobile.matches || motion.matches || (!tracePending && !root.hasAttribute('data-opening'))) return;
    const imageEl = root.querySelector('[data-location-panel]:not([hidden]) article:not([hidden]) .dispatch-image');
    const svgEl = trace.ownerSVGElement;
    if (!imageEl || !svgEl) return;
    const stageBounds = stage.getBoundingClientRect();
    const image = imageEl.getBoundingClientRect();
    const origin = svgEl.getBoundingClientRect();
    const startX = stageBounds.left + pinX - origin.left;
    const startY = stageBounds.top + pinY - origin.top;
    const endX = image.right - origin.left;
    const endY = image.top + image.height / 2 - origin.top;
    trace.setAttribute('d', `M ${startX.toFixed(1)} ${startY.toFixed(1)} L ${endX.toFixed(1)} ${endY.toFixed(1)}`);
    if (!tracePending) return;
    tracePending = false;
    root.dataset.opened = 'true';
    root.dataset.opening = 'true';
    traceTimer = setTimeout(clearTrace, 1650);
  }

  function computeBaseDistance() {
    if (mobile.matches && !exploring) return 3.65;
    // Keep the whole globe + atmosphere rim inside ~76% of the stage, with margin on every side.
    const effectiveRadius = RADIUS * 1.035;
    const vTan = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const hTan = vTan * Math.max(camera.aspect, 0.72);
    const fitVertical = effectiveRadius * Math.hypot(1, 1 / (0.76 * vTan));
    const fitHorizontal = effectiveRadius * Math.hypot(1, 1 / (0.78 * hTan));
    return Math.max(fitVertical, fitHorizontal);
  }

  function goalQuaternion(index: number) {
    const place = locations[index]?.location;
    if (!place) return world.quaternion.clone();
    const vector = pins[index].normal;
    const pitch = THREE.MathUtils.degToRad(place.lat - (mobile.matches && !exploring ? 30 : 6));
    const yaw = -Math.atan2(vector.x, vector.z);
    return new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, 0, 'XYZ'));
  }

  function setHoveredPin(next: number) {
    if (hoveredPin === next) return;
    hoveredPin = next;
    labels.forEach((label, i) => {
      if (i === hoveredPin) label.dataset.hovered = 'true';
      else delete label.dataset.hovered;
    });
    if (next >= 0) {
      const point = pinScreen[next];
      const nearby = pickNearbyCities(projectedCities(), point.x, point.y);
      const action = NEARBY_CITY_PICKER_ENABLED && nearby.length > 1 ? 'Choose city' : 'View dispatches';
      labels[next].setAttribute('aria-label', `${cityNames[next]} · ${action}`);
    }
    labelsDirty = true;
    if (!pointer?.moved) canvas.style.cursor = hoveredPin >= 0 ? 'pointer' : 'grab';
    invalidate();
  }

  /** Hit-test pins (dot radius) and their visible labels directly on the canvas. */
  function pickPin(clientX: number, clientY: number) {
    const bounds = stage.getBoundingClientRect();
    const px = clientX - bounds.left;
    const py = clientY - bounds.top;
    for (let i = 0; i < pinScreen.length; i++) {
      const p = pinScreen[i];
      if (p.visible && px >= p.left && px <= p.right && py >= p.top && py <= p.bottom) return i;
    }
    let best = -1;
    let bestDist = PIN_HIT_RADIUS;
    for (let i = 0; i < pinScreen.length; i++) {
      const p = pinScreen[i];
      if (!p.front) continue;
      const dist = Math.hypot(p.x - px, p.y - py);
      if (dist <= bestDist) {
        bestDist = dist;
        best = i;
      }
    }
    if (best >= 0) return best;
    // Keep a displaced hover label reachable across its short leader line.
    const current = pinScreen[hoveredPin];
    if (current?.visible) {
      const endX = Math.max(current.left, Math.min(current.right, current.x));
      const endY = Math.max(current.top, Math.min(current.bottom, current.y));
      const dx = endX - current.x;
      const dy = endY - current.y;
      const t = Math.max(0, Math.min(1, ((px - current.x) * dx + (py - current.y) * dy) / Math.max(1, dx * dx + dy * dy)));
      if (Math.hypot(px - current.x - t * dx, py - current.y - t * dy) <= 8) return hoveredPin;
    }
    return -1;
  }

  function projectedCities() {
    return pinScreen.flatMap((point, index) => point.front ? [{ index, x: point.x, y: point.y }] : []);
  }

  function openPicker(members: number[], trigger: HTMLElement = canvas) {
    pickerTrigger = trigger;
    stopTour();
    flight = null;
    inertia = false;
    targetRotation.copy(world.quaternion);
    setHoveredPin(-1);
    pickerOptions.replaceChildren();
    for (const index of members) {
      const option = document.createElement('button');
      option.type = 'button';
      option.dataset.pickerIndex = String(index);
      const name = document.createElement('span');
      name.textContent = cityNames[index];
      const count = document.createElement('small');
      const available = root.querySelectorAll(`[data-location-panel="${index}"] [data-dispatch]:not([data-out-of-period="true"])`).length;
      count.textContent = `${available} ${available === 1 ? 'dispatch' : 'dispatches'}`;
      option.append(name, count);
      option.setAttribute('aria-pressed', String(index === selected));
      pickerOptions.append(option);
    }
    picker.hidden = false;
    heroCopy.dataset.pickerOpen = 'true';
    root.dataset.choosing = 'true';
    status.textContent = 'Choose a nearby city from the dispatch list.';
    pickerOptions.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
    if (mobile.matches) picker.scrollIntoView({ behavior: motion.matches ? 'instant' : 'smooth', block: 'start' });
    invalidate();
  }
  picker.addEventListener('click', event => {
    const option = (event.target as Element).closest<HTMLElement>('[data-picker-index]');
    if (option) {
      root.dispatchEvent(new CustomEvent('globe-pin-select', { detail: { index: Number(option.dataset.pickerIndex) } }));
      closePicker();
      root.querySelector<HTMLButtonElement>(`[data-select-location="${option.dataset.pickerIndex}"]`)?.focus({ preventScroll: true });
    }
    if ((event.target as Element).closest('[data-close-pin-picker]')) closePicker(true);
  }, { signal });
  picker.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); closePicker(true); }
  }, { signal });

  labels.forEach((label, index) => {
    label.addEventListener('pointerenter', () => setHoveredPin(index), { signal });
    label.addEventListener('pointerleave', () => setHoveredPin(-1), { signal });
    label.addEventListener('focus', () => setHoveredPin(index), { signal });
    label.addEventListener('blur', () => setHoveredPin(-1), { signal });
    label.addEventListener('click', event => {
      event.stopPropagation();
      const point = pinScreen[index];
      if (!point.front) return;
      const nearby = pickNearbyCities(projectedCities(), point.x, point.y);
      if (NEARBY_CITY_PICKER_ENABLED && nearby.length > 1) openPicker(nearby, label);
      else root.dispatchEvent(new CustomEvent('globe-pin-select', { detail: { index } }));
    }, { signal });
  });

  function render(now: number) {
    raf = 0;
    if (disposed || !ready || contextLost || !inView || document.hidden) return;
    const elapsed = lastFrame ? (now - lastFrame) / 1000 : 1 / 60;
    const dt = Math.min(Math.max(elapsed, 0.001), 0.05);
    lastFrame = now;

    let animating = false;
    if (flight) {
      if (motion.matches) {
        world.quaternion.copy(flight.to);
        targetRotation.copy(flight.to);
        camera.position.z = baseDistance;
        flight = null;
        if (focusTarget !== null) arriveAtLocation();
      } else {
        if (flight.start < 0) flight.start = now;
        const t = Math.min(1, (now - flight.start) / flight.duration);
        if (focusTarget !== null) {
          // Fade out on approach; keep the outgoing story readable during takeoff.
          const fade = easeInOutCubic(Math.min(1, Math.max(0, (t - 0.35) / 0.65)));
          root.style.setProperty('--depart-opacity', String(1 - fade));
          root.style.setProperty('--depart-y', `${-8 * fade}px`);
        }
        world.quaternion.slerpQuaternions(flight.from, flight.to, easeInOutCubic(t));
        targetRotation.copy(world.quaternion);
        camera.position.z = baseDistance + Math.sin(Math.PI * t) * flight.arc;
        if (t >= 1) {
          const shouldTrace = flight.traceOnArrive;
          world.quaternion.copy(flight.to);
          targetRotation.copy(flight.to);
          camera.position.z = baseDistance;
          flight = null;
          if (focusTarget !== null) arriveAtLocation();
          if (shouldTrace) triggerTrace();
        } else {
          animating = true;
        }
      }
    } else {
      if (!pointer?.moved) {
        if (inertia && !motion.matches) {
          queueRotation(velocity.pitch * dt, velocity.yaw * dt);
          const decay = Math.exp(-4.5 * dt);
          velocity.pitch *= decay;
          velocity.yaw *= decay;
          if (Math.hypot(velocity.pitch, velocity.yaw) < 0.04) inertia = false;
          else animating = true;
        }
      }
      const angle = world.quaternion.angleTo(targetRotation);
      if (angle > 0.00015 && !motion.matches) {
        world.quaternion.slerp(targetRotation, 1 - Math.exp(-6 * dt));
        animating = true;
      } else {
        world.quaternion.copy(targetRotation);
      }
      const distDelta = baseDistance - camera.position.z;
      if (Math.abs(distDelta) > 0.001 && !motion.matches) {
        camera.position.z += distDelta * (1 - Math.exp(-6 * dt));
        animating = true;
      } else {
        camera.position.z = baseDistance;
      }
    }

    if (cloudFade) {
      if (cloudFade.start < 0) cloudFade.start = now;
      const t = motion.matches ? 1 : Math.min(1, (now - cloudFade.start) / 900);
      cloudFade.material.uniforms.uOpacity.value = t;
      if (t >= 1) cloudFade = null;
      else animating = true;
    }

    world.updateMatrixWorld(true);
    pins.forEach((pin, i) => {
      const active = activeLocations.has(i) && isCity(i);
      pin.mesh.visible = active;
      const isSelected = i === selected && focusTarget === null;
      const isHovered = i === hoveredPin && focusTarget === null;
      pin.ring.visible = active && isSelected;
      pin.hoverRing.visible = active && isHovered && !isSelected;
      pin.mesh.material = isSelected || isHovered ? activeDotMaterial : touring ? mutedDotMaterial : dotMaterial;
      pin.mesh.scale.setScalar(isHovered ? 1.52 : isSelected ? 1.32 : 1);
    });

    // Orbit in view coordinates: the observer moves relative to BOTH the Earth and the Sun.
    // The light on a given city stays constant while dragging at a fixed simulated time.
    if (exploring) {
      // Follow the shorter arc, including across the midnight seam.
      const remaining = ((targetSolarLongitude - displayedSolarLongitude + 540) % 360) - 180;
      if (motion.matches || Math.abs(remaining) < 0.015) {
        displayedSolarLongitude = targetSolarLongitude;
      } else {
        const step = Math.min(Math.abs(remaining) * (1 - Math.exp(-SUN_FOLLOW_RATE * dt)), MAX_SUN_DEGREES_PER_SECOND * dt);
        displayedSolarLongitude += Math.sign(remaining) * step;
        displayedSolarLongitude = ((displayedSolarLongitude + 540) % 360) - 180;
        animating = true;
      }
      const longitude = THREE.MathUtils.degToRad(displayedSolarLongitude);
      sun.set(Math.cos(longitude), 0, -Math.sin(longitude)).applyQuaternion(world.quaternion);
    }
    // One batched layout read (only when needed), then compositor-only writes.
    if (labelsDirty) measureLabels();
    const occupied: LabelBox[] = [];
    const points: { index: number; x: number; y: number }[] = [];
    pins.forEach((pin, i) => {
      pin.mesh.getWorldPosition(projected);
      normal.copy(pin.normal).applyQuaternion(world.quaternion);
      direction.copy(camera.position).sub(projected).normalize();
      const front = activeLocations.has(i) && isCity(i) && normal.dot(direction) > 0.12;
      projected.project(camera);
      const x = (projected.x * 0.5 + 0.5) * width;
      const y = (-projected.y * 0.5 + 0.5) * height;
      const inBounds = x >= 22 && x <= width - 22 && y >= 22 && y <= height - 56;
      pinScreen[i] = { x, y, front: front && inBounds, visible: false, left: 0, right: 0, top: 0, bottom: 0 };
      if (front && inBounds) points.push({ index: i, x, y });
    });
    root.dataset.cityPins = String(points.length);
    const order = pins
      .map((_, i) => i)
      .sort((a, b) => Number(b === hoveredPin) - Number(a === hoveredPin) || Number(b === selected) - Number(a === selected));

    for (const i of order) {
      const pin = pins[i];
      const label = labels[i];
      const p = pinScreen[i];
      const { x: pinX, y: pinY } = p;
      const front = p.front;
      if (label.dataset.mapFront !== String(front)) label.dataset.mapFront = String(front);
      if (front) {
        const point = `${pinX.toFixed(1)},${pinY.toFixed(1)}`;
        if (label.dataset.mapPoint !== point) label.dataset.mapPoint = point;
      }
      pin.mesh.visible = front;
      pin.ring.visible = front && i === selected && focusTarget === null;
      const hovered = i === hoveredPin && focusTarget === null;
      pin.hoverRing.visible = front && !(i === selected && focusTarget === null);
      pin.hoverRing.material = hovered ? hoverRingMaterial : outlineMaterial;
      pin.hoverRing.scale.setScalar(hovered ? 1.12 : 0.62);

      const isPriority = i === selected || i === hoveredPin;
      const placement = front && isPriority && focusTarget === null
        ? placeMapLabel({ index: i, x: pinX, y: pinY }, labelWidths[i], LABEL_HALF_HEIGHT * 2,
          { width, height }, points, occupied, labelPlacements[i]) : null;
      const visible = placement !== null;
      pinScreen[i] = { ...p, visible, left: placement?.left ?? 0, right: placement?.right ?? 0, top: placement?.top ?? 0, bottom: placement?.bottom ?? 0 };

      if (front && i === selected) updateTrace(pinX, pinY);
      if (placement) {
        labelPlacements[i] = placement.key;
        label.dataset.labelPlacement = placement.key;
        label.style.transform = `translate3d(${placement.left.toFixed(1)}px, ${placement.top.toFixed(1)}px, 0)`;
        labelLeaders[i].setAttribute('d', `M ${pinX.toFixed(1)} ${pinY.toFixed(1)} L ${placement.endX.toFixed(1)} ${placement.endY.toFixed(1)}`);
        occupied.push(placement);
      }
      if (labelVisible[i] !== visible) {
        labelVisible[i] = visible;
        label.style.opacity = visible ? '1' : '0';
        labelLeaders[i].style.opacity = visible ? '1' : '0';
        label.tabIndex = visible ? 0 : -1;
        label.setAttribute('aria-hidden', String(!visible));
      }
    }
    renderer.render(scene, camera);
    frameCount++;
    if (!animating) {
      lastFrame = 0;
      root.dataset.frames = String(frameCount);
      root.dataset.drawCalls = String(renderer.info.render.calls);
      root.dataset.cameraDistance = camera.position.z.toFixed(3);
    }
    if (animating) invalidate();
  }

  invalidate = () => {
    if (!raf && !disposed && ready && !contextLost && inView && !document.hidden) {
      raf = requestAnimationFrame(render);
    }
  };

  function clearDeparture() {
    focusTarget = null;
    delete root.dataset.focusFlight;
    delete root.dataset.focusTarget;
    pendingSlug = null;
    root.style.removeProperty('--depart-opacity');
    root.style.removeProperty('--depart-y');
  }

  function stopTour() {
    clearTimeout(tourTimer);
    if (focusTarget !== null) {
      targetRotation.copy(world.quaternion);
      flight = null;
      clearDeparture();
      invalidate();
    }
    touring = false;
    delete root.dataset.touring;
    invalidate();
    tourButton.setAttribute('aria-pressed', 'false');
    tourButton.textContent = '▶ News tour';
  }

  function scheduleStop() {
    const next = stops[(stops.indexOf(selected) + 1) % stops.length];
    const slug = firstAvailableSlug(next);
    if (!slug) return;
    const image = root.querySelector<HTMLImageElement>(`[data-dispatch="${CSS.escape(slug)}"] img`);
    if (image) image.loading = 'eager';
    tourTimer = setTimeout(() => {
      clearTrace();
      focusTarget = next;
      pendingSlug = slug;
      root.dataset.focusTarget = String(next);
      root.dataset.focusFlight = 'true';
      focusCamera(false, true, next);
      if (!flight) arriveAtLocation();
    }, 4000);
  }

  function arriveAtLocation() {
    if (focusTarget === null) return;
    selected = focusTarget;
    const slug = pendingSlug ?? firstAvailableSlug(selected);
    clearDeparture();
    if (slug) showFocusedStory(slug);
    labelsDirty = true;
    status.textContent = `${locations[selected].location.label} in focus.`;
    if (touring) scheduleStop();
  }

  function focusCamera(immediate = false, traceOnArrive = false, index = selected) {
    inertia = false;
    const place = locations[index]?.location;
    if (!place) return;
    const goal = goalQuaternion(index);

    if (immediate || motion.matches) {
      flight = null;
      targetRotation.copy(goal);
      world.quaternion.copy(goal);
      if (tracePending && !mobile.matches && !motion.matches) {
        tracePending = false;
        const startOffset = goal.clone().premultiply(new THREE.Quaternion().setFromAxisAngle(yAxis, -0.18));
        world.quaternion.copy(startOffset);
        flight = { from: startOffset, to: goal, start: -1, duration: 1200, arc: 0.14, traceOnArrive: true };
      }
    } else {
      const from = world.quaternion.clone();
      const angle = from.angleTo(goal);
      targetRotation.copy(goal);
      if (angle < 0.002) {
        flight = null;
        world.quaternion.copy(goal);
        if (traceOnArrive) triggerTrace();
      } else {
        const ratio = Math.min(angle / Math.PI, 1);
        const duration = focusTarget !== null ? Math.round(950 + ratio * 350) : Math.round(900 + ratio * 850);
        const arc = mobile.matches ? 0 : Math.sin(Math.min(angle * 0.5, Math.PI * 0.5)) * Math.min(angle * 0.42, 0.92);
        flight = { from, to: goal, start: -1, duration, arc, traceOnArrive };
      }
    }
    if (focusTarget === null) status.textContent = `${place.label} in focus.`;
    lastFrame = 0;
    invalidate();
  }

  function firstAvailableSlug(index: number) {
    return root.querySelector<HTMLElement>(`[data-location-panel="${index}"] [data-dispatch]:not([data-out-of-period="true"])`)?.dataset.dispatch;
  }

  root.addEventListener('globe-focus-request', event => {
    const { index, slug } = (event as CustomEvent<{ index: number; slug: string }>).detail;
    if (!activeLocations.has(index) || !locations[index]?.stories.some(story => story.slug === slug)) return;
    closePicker();
    stopTour();
    setHoveredPin(-1);
    clearTrace();
    pendingSlug = slug;
    focusTarget = index;
    root.dataset.focusTarget = String(index);
    root.dataset.focusFlight = 'true';
    const image = root.querySelector<HTMLImageElement>(`[data-dispatch="${CSS.escape(slug)}"] img`);
    if (image) image.loading = 'eager';
    focusCamera(!inView || document.hidden, true, index);
    if (!flight) arriveAtLocation();
  }, { signal });
  root.addEventListener('globe-period-change', () => {
    closePicker();
    stopTour();
    activeLocations.clear();
    for (const index of JSON.parse(root.dataset.activeLocations ?? '[]')) activeLocations.add(index);
    stops = locations.map((_, index) => index).filter(index => activeLocations.has(index) && isCity(index));
    selected = Number(root.dataset.selected);
    setHoveredPin(-1);
    labelsDirty = true;
    clearTrace();
    tourButton.disabled = motion.matches || !ready || contextLost || stops.length < 2;
    if (selected >= 0) focusCamera(true, false);
    invalidate();
  }, { signal });
  heroCopy.addEventListener('focusin', () => { if (touring) stopTour(); }, { signal });

  function resize() {
    const bounds = stage.getBoundingClientRect();
    const nextWidth = Math.max(1, Math.round(bounds.width));
    const nextHeight = Math.max(1, Math.round(bounds.height));
    width = nextWidth;
    height = nextHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    baseDistance = computeBaseDistance();
    if (!flight) camera.position.z = baseDistance;
    world.position.y = mobile.matches && !exploring ? -1.12 : 0;
    camera.updateProjectionMatrix();
    labelsDirty = true;
    invalidate();
  }

  focusCamera(true, false);
  mobile.addEventListener(
    'change',
    () => {
      stopTour();
      clearTrace();
      resize();
      focusCamera(true, false);
    },
    { signal },
  );
  document.fonts?.ready.then(() => {
    labelsDirty = true;
    invalidate();
  });

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(stage);

  const observer = new IntersectionObserver(
    ([entry]) => {
      inView = entry.isIntersecting;
      if (!inView) stopTour();
      if (!inView && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else {
        lastFrame = 0;
        invalidate();
      }
    },
    { threshold: 0.01 },
  );
  observer.observe(stage);

  function previewSolarTime() {
    const minutes = hourInput.valueAsNumber;
    const clock = [Math.floor(minutes / 60), minutes % 60].map(n => String(n).padStart(2, '0')).join(':');
    timeOutput.value = clock;
    hourInput.setAttribute('aria-valuetext', `${clock} UTC`);
  }

  function applySolarTime() {
    // Equinox approximation: the subsolar meridian is Greenwich at noon UTC.
    targetSolarLongitude = 180 - hourInput.valueAsNumber / 4;
    invalidate();
  }

  function setExploring(active: boolean) {
    stopTour();
    clearTrace();
    flight = null;
    inertia = false;
    targetRotation.copy(world.quaternion);
    exploring = active;
    root.toggleAttribute('data-exploring', active);
    exploreTools.hidden = !active;
    exploreButton.setAttribute('aria-pressed', String(active));
    resize();
    if (active) {
      previewSolarTime();
      applySolarTime();
      displayedSolarLongitude = targetSolarLongitude;
      status.textContent = 'Explore Earth. Drag to orbit, or change simulated UTC to move the sunlight.';
    } else {
      sun.copy(editionSun);
      focusCamera(false);
    }
    invalidate();
  }

  exploreButton.addEventListener('click', () => setExploring(!exploring), { signal });
  hourInput.addEventListener('input', previewSolarTime, { signal });
  hourInput.addEventListener('change', () => {
    flight = null;
    inertia = false;
    targetRotation.copy(world.quaternion);
    applySolarTime();
  }, { signal });
  root.querySelector('#night-side')!.addEventListener('click', () => {
    clearTrace();
    inertia = false;
    // Look straight at the anti-solar meridian, keeping north up and the clock unchanged.
    const night = geographicVector(0, targetSolarLongitude + 180);
    const to = new THREE.Quaternion().setFromAxisAngle(yAxis, -Math.atan2(night.x, night.z));
    targetRotation.copy(to);
    if (motion.matches) {
      flight = null;
      world.quaternion.copy(to);
    } else {
      flight = {from: world.quaternion.clone(), to, start: -1, duration: 1450, arc: 0.24, traceOnArrive: false};
    }
    status.textContent = `Night hemisphere at ${timeOutput.value} UTC.`;
    invalidate();
  }, { signal });

  tourButton.addEventListener(
    'click',
    () => {
      if (touring) {
        stopTour();
        status.textContent = 'News tour paused.';
      } else {
        closePicker();
        if (exploring) setExploring(false);
        touring = true;
        root.dataset.touring = 'true';
        setHoveredPin(-1);
        inertia = false;
        tourButton.textContent = 'Ⅱ Pause tour';
        tourButton.setAttribute('aria-pressed', 'true');
        status.textContent = 'News tour playing.';
        if (focusTarget === null) scheduleStop();
        invalidate();
      }
    },
    { signal },
  );

  root.querySelector('#reset-view')!.addEventListener(
    'click',
    () => {
      stopTour();
      clearTrace();
      focusCamera(false, false);
    },
    { signal },
  );

  canvas.addEventListener(
    'pointerdown',
    event => {
      if (!ready || contextLost || event.button !== 0) return;
      closePicker();
      pendingTap = null;
      inertia = false;
      velocity.pitch = 0;
      velocity.yaw = 0;
      pointer = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        startX: event.clientX,
        startY: event.clientY,
        moved: false,
      };
      lastMoveTime = performance.now();
      canvas.setPointerCapture(event.pointerId);
    },
    { signal },
  );

  canvas.addEventListener(
    'pointermove',
    event => {
      if (!ready || contextLost) return;
      if (!pointer || pointer.id !== event.pointerId) {
        setHoveredPin(pickPin(event.clientX, event.clientY));
        return;
      }
      if (!pointer.moved && Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) >= DRAG_THRESHOLD) {
        pointer.moved = true;
        clearTrace();
        // Freeze any flight exactly where it is so the drag continues from what is on screen.
        if (flight) {
          targetRotation.copy(world.quaternion);
          flight = null;
        }
        stopTour();
        setHoveredPin(-1);
        canvas.style.cursor = 'grabbing';
        canvas.focus({ preventScroll: true });
      }
      if (!pointer.moved) return;
      const now = performance.now();
      const elapsed = Math.max(8, now - lastMoveTime) / 1000;
      lastMoveTime = now;
      const pitch = (event.clientY - pointer.y) * DRAG_SPEED;
      const yaw = (event.clientX - pointer.x) * DRAG_SPEED;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      queueRotation(pitch, yaw);
      velocity.pitch = velocity.pitch * 0.55 + (pitch / elapsed) * 0.45;
      velocity.yaw = velocity.yaw * 0.55 + (yaw / elapsed) * 0.45;
      invalidate();
    },
    { signal },
  );

  canvas.addEventListener(
    'pointerleave',
    () => {
      if (!pointer) setHoveredPin(-1);
    },
    { signal },
  );

  canvas.addEventListener(
    'pointerup',
    event => {
      if (!pointer || pointer.id !== event.pointerId) return;
      const dragged = pointer.moved;
      pointer = null;
      if (dragged) {
        const speed = Math.hypot(velocity.pitch, velocity.yaw);
        const fresh = performance.now() - lastMoveTime < 90;
        if (fresh && speed > 0.35 && !motion.matches) {
          const scale = Math.min(1, MAX_INERTIA / speed) * 0.65;
          velocity.pitch *= scale;
          velocity.yaw *= scale;
          inertia = true;
          invalidate();
        }
      } else {
        pendingTap = { x: event.clientX, y: event.clientY };
      }
      canvas.style.cursor = pickPin(event.clientX, event.clientY) >= 0 ? 'pointer' : 'grab';
    },
    { signal },
  );

  // Let the native click target settle before changing mobile layout or scrolling.
  // Opening on pointerup lets the following compatibility click hit a newly moved option.
  canvas.addEventListener('click', () => {
    const tap = pendingTap;
    pendingTap = null;
    if (!tap || !ready || contextLost) return;
    const bounds = stage.getBoundingClientRect();
    const nearby = pickNearbyCities(projectedCities(), tap.x - bounds.left, tap.y - bounds.top);
    if (NEARBY_CITY_PICKER_ENABLED && nearby.length > 1) openPicker(nearby);
    else if (nearby.length > 0) root.dispatchEvent(new CustomEvent('globe-pin-select', { detail: { index: nearby[0] } }));
  }, { signal });

  for (const type of ['pointercancel', 'lostpointercapture'] as const) {
    canvas.addEventListener(
      type,
      () => {
        if (pointer) pendingTap = null;
        pointer = null;
        canvas.style.cursor = hoveredPin >= 0 ? 'pointer' : 'grab';
      },
      { signal },
    );
  }

  canvas.addEventListener(
    'keydown',
    event => {
      const moves: Record<string, [number, number]> = {
        ArrowLeft: [0, -0.14],
        ArrowRight: [0, 0.14],
        ArrowUp: [-0.14, 0],
        ArrowDown: [0.14, 0],
      };
      if (!moves[event.key]) return;
      event.preventDefault();
      clearTrace();
      flight = null;
      inertia = false;
      stopTour();
      const [x, y] = moves[event.key];
      targetRotation.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, 0)));
      lastFrame = 0;
      invalidate();
    },
    { signal },
  );

  motion.addEventListener(
    'change',
    () => {
      stopTour();
      inertia = false;
      if (motion.matches && flight) {
        world.quaternion.copy(flight.to);
        targetRotation.copy(flight.to);
        camera.position.z = baseDistance;
        flight = null;
      }
      if (motion.matches) focusCamera(true, false);
      tourButton.disabled = motion.matches || !ready || contextLost || stops.length < 2;
      invalidate();
    },
    { signal },
  );

  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) stopTour();
      if (document.hidden && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else {
        lastFrame = 0;
        invalidate();
      }
    },
    { signal },
  );

  const enable = () => {
    root.dataset.state = 'ready';
    canvas.tabIndex = 0;
    root.querySelectorAll<HTMLButtonElement>('[data-globe-control]').forEach(button => {
      button.disabled = false;
    });
    tourButton.disabled = motion.matches || stops.length < 2;
  };

  canvas.addEventListener(
    'webglcontextlost',
    event => {
      event.preventDefault();
      stopTour();
      if (exploring) setExploring(false);
      clearTrace();
      flight = null;
      inertia = false;
      contextLost = true;
      pointer = null;
      cancelAnimationFrame(raf);
      raf = 0;
      fallback('The 3D view was interrupted. The dispatches remain available below.');
    },
    { signal },
  );

  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      contextLost = false;
      if (ready) {
        enable();
        status.textContent = 'The 3D view has recovered.';
        invalidate();
      }
    },
    { signal },
  );

  async function load(path: string, color = false) {
    const texture = await textureLoader.loadAsync(path);
    if (disposed) {
      texture.dispose();
      throw new Error('Globe disposed');
    }
    if (color) texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 4);
    textures.push(texture);
    return texture;
  }

  const timeout = setTimeout(() => {
    if (!ready && !disposed) status.textContent = 'The Earth is taking longer to load. Read the dispatches below.';
  }, 8000);

  // Start the heavy cloud layer in parallel, but show the Earth as soon as day + night are ready.
  const cloudsPromise = load('/globe-lab/earth-clouds.jpg');
  cloudsPromise.catch(() => {});

  Promise.all([load('/globe-lab/earth-day.jpg', true), load('/globe-lab/earth-night.jpg', true)])
    .then(([day, night]) => {
      if (disposed) return;
      world.add(
        new THREE.Mesh(
          sphere,
          new THREE.ShaderMaterial({
            vertexShader: vertex,
            fragmentShader: earthFragment,
            uniforms: { uDay: { value: day }, uNight: { value: night }, uSun: { value: sun } },
          }),
        ),
      );
      const atmosphere = new THREE.Mesh(
        sphere,
        new THREE.ShaderMaterial({
          vertexShader: vertex,
          fragmentShader: atmosphereFragment,
          uniforms: { uSun: { value: sun } },
          side: THREE.BackSide,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      atmosphere.scale.setScalar(1.012);
      world.add(atmosphere);
      renderer.initTexture(day);
      renderer.initTexture(night);
      ready = true;
      clearTimeout(timeout);
      if (!contextLost) enable();
      status.textContent = motion.matches
        ? 'Reduced motion on. Drag or use arrow keys to explore.'
        : 'Drag to explore. Click any pin or place to follow its reporting.';
      lastFrame = 0;
      resize();
      invalidate();

      cloudsPromise
        .then(clouds => {
          if (disposed) return;
          const material = new THREE.ShaderMaterial({
            vertexShader: vertex,
            fragmentShader: cloudFragment,
            uniforms: { uCloud: { value: clouds }, uSun: { value: sun }, uOpacity: { value: motion.matches ? 1 : 0 } },
            transparent: true,
            depthWrite: false,
          });
          const cloud = new THREE.Mesh(sphere, material);
          cloud.scale.setScalar(1.005);
          world.add(cloud);
          cloudFade = { material, start: -1 };
          invalidate();
        })
        .catch(() => {});
    })
    .catch(() => {
      clearTimeout(timeout);
      if (!disposed) fallback('The interactive Earth could not load. Explore the dispatches below.');
    });

  resize();
  return () => {
    if (disposed) return;
    disposed = true;
    closePicker();
    stopTour();
    flight = null;
    inertia = false;
    clearTrace();
    listeners.abort();
    clearTimeout(timeout);
    cancelAnimationFrame(raf);
    resizeObserver.disconnect();
    observer.disconnect();
    const geometries = new Set<THREE.BufferGeometry>([sphere, dotGeometry, ringGeometry]);
    const materials = new Set<THREE.Material>([dotMaterial, mutedDotMaterial, activeDotMaterial, ringMaterial, hoverRingMaterial, outlineMaterial]);
    scene.traverse(object => {
      const mesh = object as THREE.Mesh;
      if (mesh.geometry) geometries.add(mesh.geometry);
      if (mesh.material) (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach(material => materials.add(material));
    });
    geometries.forEach(item => item.dispose());
    materials.forEach(item => item.dispose());
    textures.forEach(item => item.dispose());
    renderer.dispose();
    renderer.forceContextLoss();
    root.dataset.disposed = 'true';
  };
}

export function geographicVector(lat: number, lon: number, radius = 1) {
  const phi = THREE.MathUtils.degToRad(90 - lat);
  const theta = THREE.MathUtils.degToRad(lon + 180);
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  );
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
    vec3 surface = texture2D(uDay, vUv).rgb;
    vec3 day = surface;
    float luma = dot(day, vec3(0.2126, 0.7152, 0.0722));
    day = mix(vec3(luma), day, 0.65);
    day *= vec3(0.94, 0.97, 1.0) * (0.08 + 1.15 * max(light, 0.0));
    vec3 nightMap = texture2D(uNight, vUv).rgb;
    vec3 night = nightMap * vec3(1.75, 1.3, 0.78) + vec3(0.003, 0.009, 0.018);
    vec3 result = mix(night, day, daylight);
    float ocean = (1.0 - smoothstep(0.02, 0.12, surface.r)) * smoothstep(0.0, 0.04, surface.b - surface.r);
    vec3 halfDir = normalize(uSun + viewDir);
    float specular = pow(max(dot(normal, halfDir), 0.0), 30.0) * ocean * daylight;
    result += vec3(0.85, 0.88, 0.9) * specular * 0.085;
    float fresnel = pow(1.0 - max(dot(normal, viewDir), 0.0), 3.4);
    result += vec3(0.12, 0.28, 0.42) * fresnel * smoothstep(-0.25, 0.65, light) * 0.38;
    gl_FragColor = vec4(result, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
const cloudFragment = /* glsl */`
  uniform sampler2D uCloud;
  uniform vec3 uSun;
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vPositionWorld;
  void main() {
    float cloud = texture2D(uCloud, vUv).r;
    float light = max(dot(normalize(vNormalWorld), uSun), 0.0);
    gl_FragColor = vec4(vec3(0.83, 0.86, 0.88) * (0.055 + light), smoothstep(0.16, 0.86, cloud) * 0.52 * uOpacity);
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
    gl_FragColor = vec4(vec3(0.25, 0.44, 0.62), edge * sun * 0.30);
    #include <colorspace_fragment>
  }
`;
