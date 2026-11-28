import * as THREE from 'three';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { Feature, Geometry, Position } from 'geojson';
import countriesAtlas from 'world-atlas/countries-110m.json';

export interface EditorialGlobeTextures {
  albedoMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  dispose: () => void;
}

const TEX_W = 2048;
const TEX_H = 1024;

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

  // 1. Albedo Canvas: Warm Obsidian Oceans + Smoked Bronze Shelves + Burnished Terracotta/Clay Continents
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = TEX_W;
  albedoCanvas.height = TEX_H;
  const aCtx = albedoCanvas.getContext('2d');

  if (aCtx) {
    const oceanGrad = aCtx.createLinearGradient(0, 0, 0, TEX_H);
    oceanGrad.addColorStop(0.0, '#292622');
    oceanGrad.addColorStop(0.18, '#201E1B');
    oceanGrad.addColorStop(0.5, '#191715');
    oceanGrad.addColorStop(0.82, '#201E1B');
    oceanGrad.addColorStop(1.0, '#292622');
    aCtx.fillStyle = oceanGrad;
    aCtx.fillRect(0, 0, TEX_W, TEX_H);

    // Subtle deep charcoal abyssal basins
    const basins: Array<[number, number, number]> = [
      [12, -160, 290],
      [-18, -135, 250],
      [28, -42, 220],
      [-22, -16, 210],
      [-14, 78, 225],
    ];
    for (const [lat, lon, rad] of basins) {
      paintWrappedRadial(aCtx, lat, lon, rad, [
        [0, 'rgba(10, 9, 8, 0.28)'],
        [0.65, 'rgba(10, 9, 8, 0.1)'],
        [1, 'rgba(10, 9, 8, 0)'],
      ]);
    }

    // Smoked bronze coastal shelves around continents
    aCtx.lineJoin = 'round';
    aCtx.lineCap = 'round';
    traceCombinedLandPath(aCtx, prepared);
    aCtx.strokeStyle = 'rgba(74, 62, 48, 0.44)';
    aCtx.lineWidth = 14;
    aCtx.stroke();
    aCtx.strokeStyle = 'rgba(122, 99, 72, 0.34)';
    aCtx.lineWidth = 5;
    aCtx.stroke();

    // Sculpted burnished sand-clay & terracotta continents clipped strictly inside landmasses
    aCtx.save();
    traceCombinedLandPath(aCtx, prepared);
    aCtx.clip('evenodd');

    const landGrad = aCtx.createLinearGradient(0, 0, 0, TEX_H);
    landGrad.addColorStop(0.0, '#C8B596');
    landGrad.addColorStop(0.22, '#BCA37E');
    landGrad.addColorStop(0.48, '#AE8E67');
    landGrad.addColorStop(0.76, '#C2AA86');
    landGrad.addColorStop(1.0, '#CEBC9E');
    aCtx.fillStyle = landGrad;
    aCtx.fillRect(0, 0, TEX_W, TEX_H);

    // Warm terracotta & burnt sienna arid mineral plateaus
    const terracottaPlates: Array<[number, number, number]> = [
      [22, 12, 195],
      [18, 30, 135],
      [24, 47, 118],
      [42, 76, 140],
      [42, 102, 95],
      [-24, 133, 125],
      [34, -111, 95],
      [-26, -69, 70],
      [-44, -69, 60],
      [-23, 20, 78],
    ];
    for (const [lat, lon, rPx] of terracottaPlates) {
      paintWrappedRadial(aCtx, lat, lon, rPx, [
        [0, 'rgba(166, 94, 62, 0.56)'],
        [0.52, 'rgba(148, 84, 56, 0.22)'],
        [1, 'rgba(148, 84, 56, 0)'],
      ]);
    }

    // Rich smoked umber-bronze equatorial & tropical basins
    const umberBasins: Array<[number, number, number]> = [
      [-4, -62, 135],
      [0, 22, 105],
      [15, 106, 98],
      [-1, 114, 110],
      [22, 85, 88],
    ];
    for (const [lat, lon, rPx] of umberBasins) {
      paintWrappedRadial(aCtx, lat, lon, rPx, [
        [0, 'rgba(108, 84, 58, 0.42)'],
        [0.55, 'rgba(124, 98, 70, 0.16)'],
        [1, 'rgba(124, 98, 70, 0)'],
      ]);
    }

    // Sunlit champagne-gold alpine crests
    const alpineCrests: Array<[number, number, number]> = [
      [32, 85, 90],
      [-17, -69, 62],
      [-36, -70, 46],
      [45, -112, 74],
      [46.5, 10, 38],
      [73, -42, 120],
    ];
    for (const [lat, lon, rPx] of alpineCrests) {
      paintWrappedRadial(aCtx, lat, lon, rPx, [
        [0, 'rgba(234, 216, 182, 0.72)'],
        [0.48, 'rgba(206, 182, 142, 0.30)'],
        [1, 'rgba(206, 182, 142, 0)'],
      ]);
    }

    // Feathered stoneware tonal washes across continents
    const texRng = seededRand(99421);
    for (let i = 0; i < 450; i++) {
      const tx = texRng() * TEX_W;
      const ty = 70 + texRng() * (TEX_H - 160);
      const rad = 24 + texRng() * 44;
      const tone = i % 2 === 0 ? 'rgba(42, 32, 22, 0.055)' : 'rgba(245, 232, 206, 0.05)';
      const grad = aCtx.createRadialGradient(tx, ty, rad * 0.05, tx, ty, rad);
      grad.addColorStop(0, tone);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      aCtx.fillStyle = grad;
      aCtx.beginPath();
      aCtx.arc(tx, ty, rad, 0, Math.PI * 2);
      aCtx.fill();
    }
    aCtx.restore();

    // Subtle dark bronze country borders & inlaid antique-gold coastline marquetry
    traceCombinedLandPath(aCtx, prepared);
    aCtx.strokeStyle = 'rgba(32, 26, 20, 0.34)';
    aCtx.lineWidth = 0.75;
    aCtx.stroke();

    aCtx.strokeStyle = 'rgba(226, 198, 146, 0.52)';
    aCtx.lineWidth = 1.15;
    aCtx.stroke();

    // Brushed warm pewter-champagne Antarctic shelf
    traceAntarcticaShelf(aCtx);
    aCtx.fillStyle = '#B8ACA0';
    aCtx.fill();
    aCtx.strokeStyle = '#75685A';
    aCtx.lineWidth = 1.1;
    aCtx.stroke();
  }

  // 2. Roughness Canvas: Sleek satin obsidian water (0.40) vs Tactile stoneware land (0.82)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = TEX_W;
  roughCanvas.height = TEX_H;
  const rCtx = roughCanvas.getContext('2d');

  if (rCtx) {
    rCtx.fillStyle = '#666666';
    rCtx.fillRect(0, 0, TEX_W, TEX_H);

    rCtx.fillStyle = '#D2D2D2';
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
    bCtx.fillStyle = '#1E1E1E';
    bCtx.fillRect(0, 0, TEX_W, TEX_H);

    bCtx.save();
    bCtx.fillStyle = '#B8B8B8';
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
        [1, 'rgba(184, 184, 184, 0)'],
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

  return {
    albedoMap,
    roughnessMap,
    bumpMap,
    dispose: () => {
      albedoMap.dispose();
      roughnessMap.dispose();
      bumpMap.dispose();
    },
  };
}
