import * as THREE from 'three';
import type { GlobeLocation } from '../../lib/globeStories';

const RADIUS = 2;
const PIN_HIT_RADIUS = 22;
const DRAG_THRESHOLD = 4;
const DRAG_SPEED = 0.0045;
const LABEL_HALF_HEIGHT = 18;
const LABEL_PIN_OFFSET = 18;
const MAX_INERTIA = 7;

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
}

const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export function mountCinematicGlobe(root: HTMLElement, locations: GlobeLocation[]) {
  const canvas = root.querySelector<HTMLCanvasElement>('#globe-canvas')!;
  const stage = root.querySelector<HTMLElement>('#scene-stage')!;
  const status = root.querySelector<HTMLElement>('#scene-status')!;
  const rotateButton = root.querySelector<HTMLButtonElement>('#rotate-toggle')!;
  const labels = [...root.querySelectorAll<HTMLButtonElement>('[data-map-location]')];
  const trace = root.querySelector<SVGPathElement>('[data-trace]')!;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = matchMedia('(max-width: 760px)');
  const listeners = new AbortController();
  const { signal } = listeners;

  let selected = Math.max(0, Number(root.dataset.selected) || 0);
  let hoveredPin = -1;
  let invalidate = () => {};
  let disposed = false;

  const fallback = (message: string) => {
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
  const sun = new THREE.Vector3(-0.8, 0.55, 0.3).normalize();
  const sphere = new THREE.SphereGeometry(RADIUS, 96, 64);
  const textures: THREE.Texture[] = [];
  const textureLoader = new THREE.TextureLoader();

  let ready = false;
  let contextLost = false;
  let inView = true;
  let spinning = false;
  let raf = 0;
  let lastFrame = 0;
  let width = 1;
  let height = 1;
  let baseDistance = 8.1;
  let frameCount = 0;
  let flight: Flight | null = null;
  let cloudFade: { material: THREE.ShaderMaterial; start: number } | null = null;
  let pointer: { id: number; x: number; y: number; startX: number; startY: number; moved: boolean } | null = null;
  let inertia = false;
  const velocity = { pitch: 0, yaw: 0 };
  let lastMoveTime = 0;

  const dotGeometry = new THREE.SphereGeometry(0.025, 14, 10);
  const dotMaterial = new THREE.MeshBasicMaterial({ color: '#ffcaa6' });
  const activeDotMaterial = new THREE.MeshBasicMaterial({ color: '#ffdcc4' });
  const ringGeometry = new THREE.RingGeometry(0.05, 0.064, 36);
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

  const pinScreen: PinScreen[] = locations.map(() => ({ x: -9999, y: -9999, front: false, visible: false, left: 0, right: 0 }));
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
    if (mobile.matches) return 3.65;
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
    const pitch = THREE.MathUtils.degToRad(place.lat - (mobile.matches ? 30 : 6));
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
    if (!pointer?.moved) canvas.style.cursor = hoveredPin >= 0 ? 'pointer' : 'grab';
    invalidate();
  }

  /** Hit-test pins (dot radius) and their visible labels directly on the canvas. */
  function pickPin(clientX: number, clientY: number) {
    const bounds = stage.getBoundingClientRect();
    const px = clientX - bounds.left;
    const py = clientY - bounds.top;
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
    for (let i = 0; i < pinScreen.length; i++) {
      const p = pinScreen[i];
      if (p.visible && px >= p.left && px <= p.right && Math.abs(py - p.y) <= LABEL_HALF_HEIGHT) return i;
    }
    return -1;
  }

  function render(now: number) {
    raf = 0;
    if (disposed || !ready || contextLost || !inView || document.hidden) return;
    const dt = lastFrame ? Math.min(Math.max((now - lastFrame) / 1000, 0.001), 0.05) : 1 / 60;
    lastFrame = now;

    let animating = false;
    if (flight) {
      if (motion.matches) {
        world.quaternion.copy(flight.to);
        targetRotation.copy(flight.to);
        camera.position.z = baseDistance;
        flight = null;
      } else {
        if (flight.start < 0) flight.start = now;
        const t = Math.min(1, (now - flight.start) / flight.duration);
        world.quaternion.slerpQuaternions(flight.from, flight.to, easeInOutCubic(t));
        targetRotation.copy(world.quaternion);
        camera.position.z = baseDistance + Math.sin(Math.PI * t) * flight.arc;
        if (t >= 1) {
          const shouldTrace = flight.traceOnArrive;
          world.quaternion.copy(flight.to);
          targetRotation.copy(flight.to);
          camera.position.z = baseDistance;
          flight = null;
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
        } else if (spinning && !motion.matches) {
          queueRotation(0, dt * 0.055);
          animating = true;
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
      const isSelected = i === selected;
      const isHovered = i === hoveredPin;
      pin.ring.visible = isSelected;
      pin.hoverRing.visible = isHovered && !isSelected;
      pin.mesh.material = isSelected || isHovered ? activeDotMaterial : dotMaterial;
      pin.mesh.scale.setScalar(isHovered ? 1.52 : isSelected ? 1.32 : 1);
    });

    renderer.render(scene, camera);

    // One batched layout read (only when needed), then compositor-only writes.
    if (labelsDirty) measureLabels();
    const occupied: { left: number; right: number; y: number }[] = [];
    const order = pins
      .map((_, i) => i)
      .sort((a, b) => Number(b === selected) - Number(a === selected) || Number(b === hoveredPin) - Number(a === hoveredPin));

    for (const i of order) {
      const pin = pins[i];
      const label = labels[i];
      pin.mesh.getWorldPosition(projected);
      normal.copy(pin.normal).applyQuaternion(world.quaternion);
      direction.copy(camera.position).sub(projected).normalize();
      const front = normal.dot(direction) > 0.12;
      projected.project(camera);
      const pinX = (projected.x * 0.5 + 0.5) * width;
      const pinY = (-projected.y * 0.5 + 0.5) * height;

      const left = pinX - LABEL_PIN_OFFSET;
      const right = left + labelWidths[i];
      const isPriority = i === selected || i === hoveredPin;
      const crowded = !isPriority && occupied.some(box => left < box.right + 8 && right + 8 > box.left && Math.abs(pinY - box.y) < 34);
      const inBounds = pinX > 12 && right < width - 6 && pinY > 20 && pinY < height - 42;
      const visible = front && !crowded && (isPriority || occupied.length < 7) && inBounds;
      pinScreen[i] = { x: pinX, y: pinY, front, visible, left, right };

      if (front && i === selected) updateTrace(pinX, pinY);
      label.style.transform = `translate3d(${left.toFixed(1)}px, ${(pinY - LABEL_HALF_HEIGHT).toFixed(1)}px, 0)`;
      if (labelVisible[i] !== visible) {
        labelVisible[i] = visible;
        label.style.opacity = visible ? '1' : '0';
        label.tabIndex = visible ? 0 : -1;
        label.setAttribute('aria-hidden', String(!visible));
      }
      if (visible) occupied.push({ left, right, y: pinY });
    }

    frameCount++;
    if (!animating) {
      lastFrame = 0;
      root.dataset.frames = String(frameCount);
      root.dataset.drawCalls = String(renderer.info.render.calls);
      root.dataset.spinning = String(spinning);
      root.dataset.cameraDistance = camera.position.z.toFixed(3);
    }
    if (animating) invalidate();
  }

  invalidate = () => {
    if (!raf && !disposed && ready && !contextLost && inView && !document.hidden) {
      raf = requestAnimationFrame(render);
    }
  };

  const stopRotation = () => {
    spinning = false;
    rotateButton.setAttribute('aria-pressed', 'false');
  };

  function focusCamera(immediate = false, traceOnArrive = false) {
    stopRotation();
    inertia = false;
    const place = locations[selected]?.location;
    if (!place) return;
    const goal = goalQuaternion(selected);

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
        const duration = Math.round(900 + ratio * 850);
        const arc = mobile.matches ? 0 : Math.sin(Math.min(angle * 0.5, Math.PI * 0.5)) * Math.min(angle * 0.42, 0.92);
        flight = { from, to: goal, start: -1, duration, arc, traceOnArrive };
      }
    }
    status.textContent = `${place.label} in focus.`;
    lastFrame = 0;
    invalidate();
  }

  root.addEventListener(
    'dispatch-selected',
    () => {
      selected = Math.max(0, Number(root.dataset.selected) || 0);
      labelsDirty = true; // the selected label switches to a bolder weight
      clearTrace();
      focusCamera(false, true);
    },
    { signal },
  );

  function resize() {
    const bounds = stage.getBoundingClientRect();
    const nextWidth = Math.max(1, Math.round(bounds.width));
    const nextHeight = Math.max(1, Math.round(bounds.height));
    if (nextWidth === width && nextHeight === height && frameCount > 0) return;
    width = nextWidth;
    height = nextHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    baseDistance = computeBaseDistance();
    if (!flight) camera.position.z = baseDistance;
    world.position.y = mobile.matches ? -1.12 : 0;
    camera.updateProjectionMatrix();
    labelsDirty = true;
    invalidate();
  }

  focusCamera(true, false);
  mobile.addEventListener(
    'change',
    () => {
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

  rotateButton.addEventListener(
    'click',
    () => {
      clearTrace();
      flight = null;
      inertia = false;
      spinning = !spinning;
      rotateButton.setAttribute('aria-pressed', String(spinning));
      status.textContent = spinning ? 'Auto-rotation on. Drag to pause.' : 'Auto-rotation paused.';
      lastFrame = 0;
      invalidate();
    },
    { signal },
  );

  root.querySelector('#reset-view')!.addEventListener(
    'click',
    () => {
      clearTrace();
      focusCamera(false, false);
    },
    { signal },
  );

  canvas.addEventListener(
    'pointerdown',
    event => {
      if (!ready || contextLost || event.button !== 0) return;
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
        stopRotation();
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
        const hit = pickPin(event.clientX, event.clientY);
        if (hit >= 0) root.dispatchEvent(new CustomEvent('globe-pin-select', { detail: { index: hit } }));
      }
      canvas.style.cursor = pickPin(event.clientX, event.clientY) >= 0 ? 'pointer' : 'grab';
    },
    { signal },
  );

  for (const type of ['pointercancel', 'lostpointercapture'] as const) {
    canvas.addEventListener(
      type,
      () => {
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
      stopRotation();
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
      stopRotation();
      inertia = false;
      if (motion.matches && flight) {
        world.quaternion.copy(flight.to);
        targetRotation.copy(flight.to);
        camera.position.z = baseDistance;
        flight = null;
      }
      rotateButton.disabled = motion.matches || !ready || contextLost;
      invalidate();
    },
    { signal },
  );

  document.addEventListener(
    'visibilitychange',
    () => {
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
    rotateButton.disabled = motion.matches;
  };

  canvas.addEventListener(
    'webglcontextlost',
    event => {
      event.preventDefault();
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
      atmosphere.scale.setScalar(1.028);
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
    flight = null;
    inertia = false;
    clearTrace();
    listeners.abort();
    clearTimeout(timeout);
    cancelAnimationFrame(raf);
    resizeObserver.disconnect();
    observer.disconnect();
    const geometries = new Set<THREE.BufferGeometry>([sphere, dotGeometry, ringGeometry]);
    const materials = new Set<THREE.Material>([dotMaterial, activeDotMaterial, ringMaterial, hoverRingMaterial]);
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
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vNormalWorld;
  varying vec3 vPositionWorld;
  void main() {
    float cloud = texture2D(uCloud, vUv).r;
    float light = max(dot(normalize(vNormalWorld), uSun), 0.0);
    gl_FragColor = vec4(vec3(0.65, 0.76, 0.83) * (0.25 + light * 1.1), smoothstep(0.16, 0.86, cloud) * 0.52 * uOpacity);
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
