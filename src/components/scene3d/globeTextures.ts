import * as THREE from 'three';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { Feature, Geometry, Position } from 'geojson';
import countriesAtlas from 'world-atlas/countries-110m.json';

export interface EditorialGlobeTextures {
  albedoMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  cloudMap: THREE.CanvasTexture;
  dispose: () => void;
}

const TEX_W = 2048;
const TEX_H = 1024;
const CLOUD_W = 1024;
const CLOUD_H = 512;

function lonToX(lon: number, width = TEX_W): number {
  return ((lon + 180) / 360) * width;
}

function latToY(lat: number, height = TEX_H): number {
  return ((90 - lat) / 180) * height;
}

function unwrapRing(ring: Position[]): Array<[number, number]> {
  if (ring.length === 0) return [];
  let prevLon = ring[0][0];
  const points: Array<[number, number]> = [[lonToX(prevLon), latToY(ring[0][1])]];

  for (let i = 1; i < ring.length; i++) {
    let lon = ring[i][0];
    while (lon - prevLon > 180) lon -= 360;
    while (lon - prevLon < -180) lon += 360;
    prevLon = lon;
    points.push([lonToX(lon), latToY(ring[i][1])]);
  }
  return points;
}

function extractPolygons(geometry: Geometry | null): Array<Array<Array<[number, number]>>> {
  if (!geometry) return [];
  if (geometry.type === 'Polygon') {
    return [geometry.coordinates.map((ring) => unwrapRing(ring))];
  }
  if (geometry.type === 'MultiPolygon') {
    return geometry.coordinates.map((poly) => poly.map((ring) => unwrapRing(ring)));
  }
  return [];
}

function getPolygonWrapOffsets(rings: Array<Array<[number, number]>>): number[] {
  let minX = Infinity;
  let maxX = -Infinity;
  for (const ring of rings) {
    for (const [x] of ring) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
    }
  }
  const offsets = [0];
  if (maxX > TEX_W) offsets.push(-TEX_W);
  if (minX < 0) offsets.push(TEX_W);
  return offsets;
}

function appendRingsToPath(
  ctx: CanvasRenderingContext2D,
  rings: Array<Array<[number, number]>>,
  offsetX: number
) {
  for (const ring of rings) {
    if (ring.length < 2) continue;
    ctx.moveTo(ring[0][0] + offsetX, ring[0][1]);
    for (let i = 1; i < ring.length; i++) {
      ctx.lineTo(ring[i][0] + offsetX, ring[i][1]);
    }
    ctx.closePath();
  }
}

function traceCombinedLandPath(
  ctx: CanvasRenderingContext2D,
  prepared: Array<{ polygons: Array<Array<Array<[number, number]>>> }>
) {
  ctx.beginPath();
  for (const item of prepared) {
    for (const rings of item.polygons) {
      for (const offsetX of getPolygonWrapOffsets(rings)) {
        appendRingsToPath(ctx, rings, offsetX);
      }
    }
  }
}

function traceAntarcticaShelf(ctx: CanvasRenderingContext2D) {
  ctx.beginPath();
  ctx.moveTo(0, TEX_H);
  const steps = 160;
  for (let i = 0; i <= steps; i++) {
    const lon = -180 + (i / steps) * 360;
    const shelfLat =
      -72.5 +
      Math.sin(((lon * Math.PI) / 180) * 3.0) * 2.8 +
      Math.cos(((lon * Math.PI) / 180) * 7.0 + 0.8) * 1.6;
    ctx.lineTo(lonToX(lon), latToY(shelfLat));
  }
  ctx.lineTo(TEX_W, TEX_H);
  ctx.closePath();
}

function paintWrappedRadial(
  ctx: CanvasRenderingContext2D,
  lat: number,
  lon: number,
  radiusPx: number,
  stops: Array<[number, string]>,
  width = TEX_W,
  height = TEX_H
) {
  const cx = lonToX(lon, width);
  const cy = latToY(lat, height);
  const xs = [cx];
  if (cx + radiusPx > width) xs.push(cx - width);
  if (cx - radiusPx < 0) xs.push(cx + width);

  for (const x of xs) {
    const grad = ctx.createRadialGradient(x, cy, radiusPx * 0.08, x, cy, radiusPx);
    for (const [offset, col] of stops) {
      grad.addColorStop(offset, col);
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, cy, radiusPx, 0, Math.PI * 2);
    ctx.fill();
  }
}

function seededRand(seed: number): () => number {
  let s = seed | 0 || 1337;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) & 0xffffff) / 0x1000000;
  };
}

function createCloudTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = CLOUD_W;
  canvas.height = CLOUD_H;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, CLOUD_W, CLOUD_H);
    const rng = seededRand(20261128);

    // Subtle wispy synoptic cloud eddies concentrated in trade-wind & mid-latitude belts
    const bands = [
      { latCenter: 48, latSpread: 14, count: 44 },
      { latCenter: 6, latSpread: 9, count: 38 },
      { latCenter: -46, latSpread: 14, count: 42 },
    ];

    for (const band of bands) {
      for (let i = 0; i < band.count; i++) {
        const lat = band.latCenter + (rng() - 0.5) * 2 * band.latSpread;
        const lon = -180 + rng() * 360;
        const rx = 26 + rng() * 58;
        const ry = 8 + rng() * 16;
        const alpha = 0.08 + rng() * 0.13;
        const cx = lonToX(lon, CLOUD_W);
        const cy = latToY(lat, CLOUD_H);
        const tilt = (rng() - 0.5) * 0.35;

        const drawPuff = (xPos: number) => {
          ctx.save();
          ctx.translate(xPos, cy);
          ctx.rotate(tilt);
          ctx.scale(1, ry / rx);
          const grad = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
          grad.addColorStop(0, `rgba(255, 255, 255, ${alpha.toFixed(3)})`);
          grad.addColorStop(0.55, `rgba(248, 251, 255, ${(alpha * 0.45).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(248, 251, 255, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, rx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        };

        drawPuff(cx);
        if (cx + rx > CLOUD_W) drawPuff(cx - CLOUD_W);
        if (cx - rx < 0) drawPuff(cx + CLOUD_W);
      }
    }
  }

  const cloudMap = new THREE.CanvasTexture(canvas);
  cloudMap.colorSpace = THREE.SRGBColorSpace;
  cloudMap.wrapS = THREE.RepeatWrapping;
  return cloudMap;
}

export function createEditorialGlobeTextures(): EditorialGlobeTextures {
  const topology = countriesAtlas as unknown as Topology;
  const countriesObj = topology.objects.countries as GeometryCollection;
  const geo = feature(topology, countriesObj);

  const prepared = geo.features
    .filter((f: Feature<Geometry>) => String(f.id) !== '010')
    .map((f: Feature<Geometry>) => ({
      id: String(f.id ?? ''),
      polygons: extractPolygons(f.geometry),
    }));

  // 1. Albedo Canvas: Deep Sapphire-Marine Oceans + Natural Earth Biomes (zero ocean lines)
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = TEX_W;
  albedoCanvas.height = TEX_H;
  const aCtx = albedoCanvas.getContext('2d');

  if (aCtx) {
    const oceanGrad = aCtx.createLinearGradient(0, 0, 0, TEX_H);
    oceanGrad.addColorStop(0.0, '#284A63');
    oceanGrad.addColorStop(0.15, '#18364F');
    oceanGrad.addColorStop(0.48, '#122B42');
    oceanGrad.addColorStop(0.85, '#18364F');
    oceanGrad.addColorStop(1.0, '#294A63');
    aCtx.fillStyle = oceanGrad;
    aCtx.fillRect(0, 0, TEX_W, TEX_H);

    // Deep abyssal basin depth variations
    const basins: Array<[number, number, number]> = [
      [12, -160, 290], // Mid-Pacific abyss
      [-18, -135, 250], // South Pacific basin
      [28, -42, 220],  // North Atlantic basin
      [-22, -16, 210], // South Atlantic basin
      [-14, 78, 225],  // Indian Ocean basin
    ];
    for (const [lat, lon, rad] of basins) {
      paintWrappedRadial(aCtx, lat, lon, rad, [
        [0, 'rgba(8, 20, 34, 0.24)'],
        [0.65, 'rgba(8, 20, 34, 0.08)'],
        [1, 'rgba(8, 20, 34, 0)'],
      ]);
    }

    // Coastal continental shelf shallow-water glow around coastlines
    aCtx.lineJoin = 'round';
    aCtx.lineCap = 'round';
    traceCombinedLandPath(aCtx, prepared);
    aCtx.strokeStyle = 'rgba(38, 108, 128, 0.36)';
    aCtx.lineWidth = 14;
    aCtx.stroke();
    aCtx.strokeStyle = 'rgba(62, 142, 158, 0.28)';
    aCtx.lineWidth = 5;
    aCtx.stroke();

    // Natural Physical Earth Biomes clipped strictly inside real continental boundaries
    aCtx.save();
    traceCombinedLandPath(aCtx, prepared);
    aCtx.clip('evenodd');

    // Latitude base vegetation gradient (arctic tundra -> temperate olive -> lush tropics -> southern sage)
    const landGrad = aCtx.createLinearGradient(0, 0, 0, TEX_H);
    landGrad.addColorStop(0.0, '#7C8C74');
    landGrad.addColorStop(0.14, '#6A7E62');
    landGrad.addColorStop(0.24, '#58764C');
    landGrad.addColorStop(0.32, '#688454');
    landGrad.addColorStop(0.45, '#496F44');
    landGrad.addColorStop(0.54, '#3E633C');
    landGrad.addColorStop(0.64, '#4E7447');
    landGrad.addColorStop(0.78, '#6B8456');
    landGrad.addColorStop(0.88, '#7D8F68');
    landGrad.addColorStop(1.0, '#8A9A78');
    aCtx.fillStyle = landGrad;
    aCtx.fillRect(0, 0, TEX_W, TEX_H);

    // Arid Deserts & Steppe Highlands
    const desertPatches: Array<[number, number, number, string, string]> = [
      [22, 12, 195, 'rgba(201, 167, 118, 0.96)', 'rgba(185, 145, 94, 0.55)'],  // Sahara West/Center
      [18, 30, 135, 'rgba(201, 167, 118, 0.92)', 'rgba(185, 145, 94, 0.48)'],  // Sahara East/Nubia
      [24, 47, 118, 'rgba(204, 169, 118, 0.95)', 'rgba(182, 144, 92, 0.45)'],  // Arabian Peninsula / Iran
      [42, 76, 140, 'rgba(183, 162, 118, 0.85)', 'rgba(164, 142, 100, 0.35)'], // Central Asia Steppe
      [42, 102, 95, 'rgba(186, 164, 116, 0.82)', 'rgba(166, 144, 98, 0.32)'],  // Gobi / Mongolia
      [-24, 133, 125, 'rgba(188, 129, 84, 0.92)', 'rgba(201, 151, 104, 0.45)'], // Australian Outback
      [34, -111, 95, 'rgba(184, 152, 110, 0.86)', 'rgba(164, 132, 92, 0.36)'], // Sonoran / Mexico
      [-26, -69, 70, 'rgba(169, 152, 120, 0.84)', 'rgba(150, 132, 102, 0.35)'], // Atacama / Altiplano
      [-44, -69, 60, 'rgba(169, 152, 120, 0.78)', 'rgba(150, 132, 102, 0.32)'], // Patagonia
      [-23, 20, 78, 'rgba(190, 159, 110, 0.84)', 'rgba(168, 138, 94, 0.36)'],  // Kalahari / Namibia
    ];
    for (const [lat, lon, rPx, core, mid] of desertPatches) {
      paintWrappedRadial(aCtx, lat, lon, rPx, [
        [0, core],
        [0.52, mid],
        [1, 'rgba(185, 145, 94, 0)'],
      ]);
    }

    // Deep Emerald Tropical Rainforest Belts
    const forestPatches: Array<[number, number, number]> = [
      [-4, -62, 135],  // Amazon Basin
      [0, 22, 105],    // Congo Basin
      [15, 106, 98],   // Vietnam & Indochina
      [-1, 114, 110],  // Maritime SE Asia
      [22, 85, 88],    // India & Bengal
    ];
    for (const [lat, lon, rPx] of forestPatches) {
      paintWrappedRadial(aCtx, lat, lon, rPx, [
        [0, 'rgba(46, 92, 54, 0.86)'],
        [0.55, 'rgba(58, 106, 62, 0.42)'],
        [1, 'rgba(58, 106, 62, 0)'],
      ]);
    }

    // Alpine Snow & High Cordillera Ridges
    const alpinePeaks: Array<[number, number, number, boolean]> = [
      [32, 85, 88, true],   // Himalayas / Tibet
      [-17, -69, 62, false],
      [-36, -70, 46, false],
      [45, -112, 74, false],
      [46.5, 10, 38, false],
      [73, -42, 120, true], // Greenland Ice Sheet
    ];
    for (const [lat, lon, rPx, highSnow] of alpinePeaks) {
      paintWrappedRadial(aCtx, lat, lon, rPx, [
        [0, highSnow ? 'rgba(224, 232, 235, 0.96)' : 'rgba(210, 214, 210, 0.78)'],
        [0.45, highSnow ? 'rgba(176, 186, 188, 0.55)' : 'rgba(142, 138, 127, 0.5)'],
        [1, 'rgba(142, 138, 127, 0)'],
      ]);
    }

    // Feathered soft-gradient terrain shading washes (no hard circular edges)
    const texRng = seededRand(99421);
    for (let i = 0; i < 480; i++) {
      const tx = texRng() * TEX_W;
      const ty = 70 + texRng() * (TEX_H - 160);
      const rad = 22 + texRng() * 48;
      const tone = i % 2 === 0 ? 'rgba(26, 42, 24, 0.065)' : 'rgba(242, 234, 212, 0.055)';
      const grad = aCtx.createRadialGradient(tx, ty, rad * 0.05, tx, ty, rad);
      grad.addColorStop(0, tone);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      aCtx.fillStyle = grad;
      aCtx.beginPath();
      aCtx.arc(tx, ty, rad, 0, Math.PI * 2);
      aCtx.fill();
    }
    aCtx.restore();

    // Ultra-delicate hairline country borders + clean subtle coastal separation
    traceCombinedLandPath(aCtx, prepared);
    aCtx.strokeStyle = 'rgba(255, 250, 240, 0.17)';
    aCtx.lineWidth = 0.65;
    aCtx.stroke();

    aCtx.strokeStyle = 'rgba(15, 34, 48, 0.35)';
    aCtx.lineWidth = 0.9;
    aCtx.stroke();

    // Soft glacial Antarctic ice shelf
    traceAntarcticaShelf(aCtx);
    aCtx.fillStyle = '#DCE5E9';
    aCtx.fill();
    aCtx.strokeStyle = '#7A99AB';
    aCtx.lineWidth = 1.1;
    aCtx.stroke();
  }

  // 2. Roughness Canvas: Glossy ocean shimmer (0.35) vs Natural matte land (0.87)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = TEX_W;
  roughCanvas.height = TEX_H;
  const rCtx = roughCanvas.getContext('2d');

  if (rCtx) {
    rCtx.fillStyle = '#5A5A5A';
    rCtx.fillRect(0, 0, TEX_W, TEX_H);

    rCtx.fillStyle = '#DEDEDE';
    traceCombinedLandPath(rCtx, prepared);
    rCtx.fill('evenodd');

    traceAntarcticaShelf(rCtx);
    rCtx.fill();
  }

  // 3. Bump / Topographic Relief Canvas
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = TEX_W;
  bumpCanvas.height = TEX_H;
  const bCtx = bumpCanvas.getContext('2d');

  if (bCtx) {
    bCtx.fillStyle = '#202020';
    bCtx.fillRect(0, 0, TEX_W, TEX_H);

    bCtx.save();
    bCtx.fillStyle = '#B6B6B6';
    bCtx.shadowColor = '#666666';
    bCtx.shadowBlur = 4;
    traceCombinedLandPath(bCtx, prepared);
    bCtx.fill('evenodd');
    traceAntarcticaShelf(bCtx);
    bCtx.fill();
    bCtx.restore();

    bCtx.save();
    traceCombinedLandPath(bCtx, prepared);
    bCtx.clip('evenodd');

    const cordilleras: Array<[number, number, number]> = [
      [33, 84, 96],
      [39, 73, 56],
      [-18, -68, 76],
      [-36, -70, 56],
      [44, -110, 78],
      [46.5, 10, 44],
      [2, 36, 62],
      [32, 53, 52],
      [9, 39, 45],
      [-5, 141, 40],
      [36, 138, 30],
      [21, 104, 34],
    ];
    for (const [lat, lon, rPx] of cordilleras) {
      paintWrappedRadial(bCtx, lat, lon, rPx, [
        [0, 'rgba(255, 255, 255, 0.94)'],
        [0.55, 'rgba(225, 225, 225, 0.45)'],
        [1, 'rgba(182, 182, 182, 0)'],
      ]);
    }
    bCtx.restore();
  }

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.anisotropy = 8;
  albedoMap.wrapS = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;

  const cloudMap = createCloudTexture();

  return {
    albedoMap,
    roughnessMap,
    bumpMap,
    cloudMap,
    dispose: () => {
      albedoMap.dispose();
      roughnessMap.dispose();
      bumpMap.dispose();
      cloudMap.dispose();
    },
  };
}
