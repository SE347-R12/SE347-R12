export interface ProjectedPin { index: number; x: number; y: number }

/** Hit a real city, then offer nearby real cities without regrouping the map. */
export function pickNearbyCities(points: ProjectedPin[], x: number, y: number, hitRadius = 22, nearbyRadius = 44): number[] {
  const ordered = [...points].sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y) || a.index - b.index);
  const hit = ordered[0];
  if (!hit || Math.hypot(hit.x - x, hit.y - y) > hitRadius) return [];
  return ordered.filter(point => Math.hypot(point.x - hit.x, point.y - hit.y) <= nearbyRadius).map(point => point.index);
}
