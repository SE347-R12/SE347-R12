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

const ATLAS_LAND_PALETTE = ['#E7DEC8', '#DDD2B9', '#D4C8AD', '#E1D7BE', '#D9CEB4'];
const VIETNAM_LAND_COLOR = '#E2B397';
const VIETNAM_BORDER_COLOR = '#B83B24';

function lonToX(lon: number): number {
  return ((lon + 180) / 360) * TEX_W;
}

function latToY(lat: number): number {
  return ((90 - lat) / 180) * TEX_H;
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

function traceRingsAtOffset(
  ctx: CanvasRenderingContext2D,
  rings: Array<Array<[number, number]>>,
  offsetX: number
) {
  ctx.beginPath();
  for (const ring of rings) {
    if (ring.length < 2) continue;
    ctx.moveTo(ring[0][0] + offsetX, ring[0][1]);
    for (let i = 1; i < ring.length; i++) {
      ctx.lineTo(ring[i][0] + offsetX, ring[i][1]);
    }
    ctx.closePath();
  }
}

function forEachWrappedPolygon(
  polygons: Array<Array<Array<[number, number]>>>,
  drawCallback: (traceAt: (ctx: CanvasRenderingContext2D) => void) => void
) {
  for (const rings of polygons) {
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

    for (const offsetX of offsets) {
      drawCallback((ctx) => traceRingsAtOffset(ctx, rings, offsetX));
    }
  }
}

function hashCountryColor(id: string | number | undefined): string {
  const num = Number(id);
  if (Number.isFinite(num) && num >= 0) {
    return ATLAS_LAND_PALETTE[Math.abs(Math.floor(num)) % ATLAS_LAND_PALETTE.length];
  }
  const str = String(id ?? '0');
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return ATLAS_LAND_PALETTE[Math.abs(h) % ATLAS_LAND_PALETTE.length];
}

function traceAntarcticaShelf(ctx: CanvasRenderingContext2D) {
  ctx.beginPath();
  ctx.moveTo(0, TEX_H);
  const steps = 160;
  for (let i = 0; i <= steps; i++) {
    const lon = -180 + (i / steps) * 360;
    const shelfLat =
      -72.5 +
      Math.sin((lon * Math.PI) / 180 * 3.0) * 2.8 +
      Math.cos((lon * Math.PI) / 180 * 7.0 + 0.8) * 1.6;
    ctx.lineTo(lonToX(lon), latToY(shelfLat));
  }
  ctx.lineTo(TEX_W, TEX_H);
  ctx.closePath();
}

function drawGraticule(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.strokeStyle = 'rgba(243, 240, 232, 0.14)';
  ctx.lineWidth = 0.85;

  for (let lon = -180; lon < 180; lon += 15) {
    const x = lonToX(lon);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, TEX_H);
    ctx.stroke();
  }

  for (let lat = -75; lat <= 75; lat += 15) {
    if (lat === 0) continue;
    const y = latToY(lat);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(TEX_W, y);
    ctx.stroke();
  }

  // Equator & Tropics in delicate dashed warm brass-ivory
  ctx.strokeStyle = 'rgba(232, 205, 148, 0.36)';
  ctx.lineWidth = 1.05;
  ctx.setLineDash([6, 6]);
  for (const lat of [0, 23.4, -23.4]) {
    const y = latToY(lat);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(TEX_W, y);
    ctx.stroke();
  }
  ctx.restore();
}

export function createEditorialGlobeTextures(): EditorialGlobeTextures {
  const topology = countriesAtlas as unknown as Topology;
  const countriesObj = topology.objects.countries as GeometryCollection;
  const geo = feature(topology, countriesObj);

  const prepared = geo.features
    .filter((f: Feature<Geometry>) => String(f.id) !== '010') // Exclude Antarctica from regular loop
    .map((f: Feature<Geometry>) => ({
      id: String(f.id ?? ''),
      polygons: extractPolygons(f.geometry),
    }));

  // 1. Albedo Canvas (Rich Slate-Teal Ocean + Coastal Halos + Warm Parchment Lands + Vietnam Highlight)
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = TEX_W;
  albedoCanvas.height = TEX_H;
  const aCtx = albedoCanvas.getContext('2d');

  if (aCtx) {
    const oceanGrad = aCtx.createLinearGradient(0, 0, 0, TEX_H);
    oceanGrad.addColorStop(0.0, '#82A8B8');
    oceanGrad.addColorStop(0.16, '#46778D');
    oceanGrad.addColorStop(0.5, '#3A6C82');
    oceanGrad.addColorStop(0.84, '#45758B');
    oceanGrad.addColorStop(1.0, '#8AAAB8');
    aCtx.fillStyle = oceanGrad;
    aCtx.fillRect(0, 0, TEX_W, TEX_H);

    // Subtle horizontal ocean current shimmer bands
    aCtx.fillStyle = 'rgba(255, 252, 244, 0.03)';
    for (let y = 40; y < TEX_H - 40; y += 22) {
      aCtx.fillRect(0, y, TEX_W, 4);
    }

    drawGraticule(aCtx);

    // Coastal shallow-water bathymetry halos
    aCtx.lineJoin = 'round';
    aCtx.lineCap = 'round';
    for (const item of prepared) {
      forEachWrappedPolygon(item.polygons, (trace) => {
        trace(aCtx);
        aCtx.strokeStyle = 'rgba(130, 186, 204, 0.42)';
        aCtx.lineWidth = 10;
        aCtx.stroke();
        aCtx.strokeStyle = 'rgba(170, 212, 224, 0.32)';
        aCtx.lineWidth = 4;
        aCtx.stroke();
      });
    }

    // Country parchment fills + interior borders
    for (const item of prepared) {
      const isVietnam = item.id === '704';
      const fillCol = isVietnam ? VIETNAM_LAND_COLOR : hashCountryColor(item.id);
      forEachWrappedPolygon(item.polygons, (trace) => {
        trace(aCtx);
        aCtx.fillStyle = fillCol;
        aCtx.fill('evenodd');
        aCtx.strokeStyle = 'rgba(45, 42, 36, 0.36)';
        aCtx.lineWidth = 1.0;
        aCtx.stroke();
      });
    }

    // Crisp coastline ink silhouette & highlight Vietnam border
    for (const item of prepared) {
      const isVietnam = item.id === '704';
      forEachWrappedPolygon(item.polygons, (trace) => {
        trace(aCtx);
        aCtx.strokeStyle = isVietnam ? VIETNAM_BORDER_COLOR : '#1F3542';
        aCtx.lineWidth = isVietnam ? 2.0 : 1.35;
        aCtx.stroke();
      });
    }

    // Stylized smooth Antarctic Polar Ice Shelf
    traceAntarcticaShelf(aCtx);
    aCtx.fillStyle = '#E7E9E6';
    aCtx.fill();
    aCtx.strokeStyle = '#7A94A1';
    aCtx.lineWidth = 1.5;
    aCtx.stroke();
  }

  // 2. Roughness Canvas (Satin ocean 0.47 vs Tactile matte paper continents 0.86)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = TEX_W;
  roughCanvas.height = TEX_H;
  const rCtx = roughCanvas.getContext('2d');

  if (rCtx) {
    rCtx.fillStyle = '#787878';
    rCtx.fillRect(0, 0, TEX_W, TEX_H);

    rCtx.fillStyle = '#DCDCDC';
    for (const item of prepared) {
      forEachWrappedPolygon(item.polygons, (trace) => {
        trace(rCtx);
        rCtx.fill('evenodd');
      });
    }
    traceAntarcticaShelf(rCtx);
    rCtx.fill();
  }

  // 3. Bump / Topographic Relief Canvas (Raised continental shelf + major mountain cordilleras)
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = TEX_W;
  bumpCanvas.height = TEX_H;
  const bCtx = bumpCanvas.getContext('2d');

  if (bCtx) {
    bCtx.fillStyle = '#242424';
    bCtx.fillRect(0, 0, TEX_W, TEX_H);

    bCtx.save();
    bCtx.fillStyle = '#C4C4C4';
    bCtx.shadowColor = '#707070';
    bCtx.shadowBlur = 4;
    for (const item of prepared) {
      forEachWrappedPolygon(item.polygons, (trace) => {
        trace(bCtx);
        bCtx.fill('evenodd');
      });
    }
    traceAntarcticaShelf(bCtx);
    bCtx.fill();
    bCtx.restore();

    // Paint mountain cordilleras clipped to landmasses (Himalayas, Andes, Rockies, Alps, East Africa)
    bCtx.save();
    bCtx.beginPath();
    for (const item of prepared) {
      for (const rings of item.polygons) {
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
        for (const offsetX of offsets) {
          for (const ring of rings) {
            if (ring.length < 2) continue;
            bCtx.moveTo(ring[0][0] + offsetX, ring[0][1]);
            for (let i = 1; i < ring.length; i++) {
              bCtx.lineTo(ring[i][0] + offsetX, ring[i][1]);
            }
            bCtx.closePath();
          }
        }
      }
    }
    bCtx.clip('evenodd');

    const mountainPatches: Array<[number, number, number]> = [
      [33, 84, 95],   // Himalayas / Tibetan Plateau
      [39, 73, 55],   // Pamir / Hindu Kush
      [-18, -68, 75], // Central Andes
      [-36, -70, 55], // Southern Andes
      [44, -110, 75], // Rocky Mountains
      [46.5, 10, 42], // Alps
      [2, 36, 58],    // East African Highlands
      [21, 104, 34],  // Northern Vietnam / Hoang Lien Son
    ];

    for (const [lat, lon, rPx] of mountainPatches) {
      const cx = lonToX(lon);
      const cy = latToY(lat);
      const rad = bCtx.createRadialGradient(cx, cy, rPx * 0.1, cx, cy, rPx);
      rad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
      rad.addColorStop(0.55, 'rgba(235, 235, 235, 0.45)');
      rad.addColorStop(1, 'rgba(196, 196, 196, 0.0)');
      bCtx.fillStyle = rad;
      bCtx.beginPath();
      bCtx.arc(cx, cy, rPx, 0, Math.PI * 2);
      bCtx.fill();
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
