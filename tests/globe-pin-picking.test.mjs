import { expect, it } from 'vitest';
import { pickNearbyCities } from '../src/lib/globePinPicking';

const points = [{ index: 0, x: 10, y: 10 }, { index: 1, x: 30, y: 20 }, { index: 2, x: 180, y: 20 }];

it('offers nearby cities when tapping a dense area, closest first', () => {
  expect(pickNearbyCities(points, 30, 20)).toEqual([1, 0]);
  expect(pickNearbyCities(points, 10, 10)).toEqual([0, 1]);
  expect(points[0].index).toBe(0);
});

it('selects an isolated city without introducing unrelated distant cities', () => {
  expect(pickNearbyCities(points, 180, 20)).toEqual([2]);
});

it('does not open a picker when tapping empty space or an empty map', () => {
  expect(pickNearbyCities(points, 100, 100)).toEqual([]);
  expect(pickNearbyCities([], 10, 10)).toEqual([]);
});
