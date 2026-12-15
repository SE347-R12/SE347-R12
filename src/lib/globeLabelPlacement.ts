import type { ProjectedPin } from './globePinPicking';

export interface LabelBox { left: number; right: number; top: number; bottom: number }
export interface MapLabelPlacement extends LabelBox { key: string; endX: number; endY: number }
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** Place the entire hit target away from other pins, without moving geographic points. */
export function placeMapLabel(anchor: ProjectedPin, labelWidth: number, labelHeight: number,
  viewport: { width: number; height: number }, points: ProjectedPin[], occupied: LabelBox[] = [], preferred?: string,
): MapLabelPlacement | null {
  const candidates: (LabelBox & { key: string })[] = [];
  for (const gap of [14, 30, 50, 74]) {
    const starts = [
      ['right', anchor.x + gap, anchor.y - labelHeight / 2],
      ['left', anchor.x - gap - labelWidth, anchor.y - labelHeight / 2],
      ['above', anchor.x - labelWidth / 2, anchor.y - gap - labelHeight],
      ['below', anchor.x - labelWidth / 2, anchor.y + gap],
      ['upper-right', anchor.x + gap, anchor.y - gap - labelHeight],
      ['upper-left', anchor.x - gap - labelWidth, anchor.y - gap - labelHeight],
      ['lower-right', anchor.x + gap, anchor.y + gap],
      ['lower-left', anchor.x - gap - labelWidth, anchor.y + gap],
    ] as const;
    for (const [side, left, top] of starts) candidates.push({ key: `${side}:${gap}`, left, top, right: left + labelWidth, bottom: top + labelHeight });
  }
  candidates.sort((a, b) => Number(b.key === preferred) - Number(a.key === preferred));
  for (const box of candidates) {
    if (box.left < 6 || box.right > viewport.width - 6 || box.top < 6 || box.bottom > viewport.height - 56) continue;
    if (occupied.some(other => box.left < other.right + 6 && box.right + 6 > other.left && box.top < other.bottom + 6 && box.bottom + 6 > other.top)) continue;
    if (points.some(point => point.index !== anchor.index && Math.hypot(point.x - clamp(point.x, box.left, box.right), point.y - clamp(point.y, box.top, box.bottom)) < 14)) continue;
    return { ...box, endX: clamp(anchor.x, box.left, box.right), endY: clamp(anchor.y, box.top + 8, box.bottom - 8) };
  }
  return null;
}
