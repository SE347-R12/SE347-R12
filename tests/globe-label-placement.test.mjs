import { expect, it } from 'vitest';
import { placeMapLabel } from '../src/lib/globeLabelPlacement';

const anchor = { index: 0, x: 180, y: 120 };
const viewport = { width: 400, height: 300 };
const touchesPin = (box, point) => Math.hypot(point.x - Math.max(box.left, Math.min(box.right, point.x)), point.y - Math.max(box.top, Math.min(box.bottom, point.y))) < 14;

it('moves a city label away from neighboring Japanese cities and their click area', () => {
  const neighbors = [{ index: 1, x: 203, y: 123 }, { index: 2, x: 219, y: 111 }];
  const box = placeMapLabel(anchor, 100, 44, viewport, [anchor, ...neighbors]);
  expect(box).not.toBeNull();
  expect(box.right).toBeLessThan(anchor.x);
  expect(neighbors.every(point => !touchesPin(box, point))).toBe(true);
});

it('keeps an existing safe placement to avoid switching sides while rotating', () => {
  const box = placeMapLabel(anchor, 80, 44, viewport, [anchor], [], 'above:14');
  expect(box.key).toBe('above:14');
});

it('fits narrow viewports and avoids already visible labels', () => {
  const pin = { ...anchor, x: 290 };
  const occupied = [{ left: 170, right: 280, top: 90, bottom: 150 }];
  const box = placeMapLabel(pin, 110, 44, { width: 320, height: 300 }, [pin], occupied);
  expect(box).not.toBeNull();
  expect(box.left).toBeGreaterThanOrEqual(6);
  expect(box.right).toBeLessThanOrEqual(314);
  expect(box.bottom <= 84 || box.top >= 156).toBe(true);
});

it('does not place a blocking label if there is no safe space', () => {
  expect(placeMapLabel(anchor, 400, 44, { width: 320, height: 100 }, [anchor])).toBeNull();
});
