import { describe, it, expect } from 'vitest';
import { buildGlobeLocations } from '../src/lib/globeStories';

const location = { label: 'Stockholm', countryCode: 'SE', lat: 59.3247, lon: 18.0646, precision: 'landmark', evidence: { text: 'The ceremony is in Stockholm.', sourceUrl: 'https://example.com/report' } };
const article = (slug, extra = {}) => ({ slug, title: slug, excerpt: 'Report', category: 'world', source: 'News', publishedAt: new Date('2026-12-09'), readingTime: 2, image: null, location, ...extra });

describe('globe editorial adapter', () => {
  it('never substitutes publisher/category coordinates for missing evidence', () => {
    expect(buildGlobeLocations([article('no-place', { location: undefined, category: 'vietnam' }), article('invalid', { location: { ...location, lat: 91 } })])).toEqual([]);
  });
  it('groups a place into one marker with independent readable stories', () => {
    const groups = buildGlobeLocations(['one', 'two', 'three', 'four', 'one'].map(slug => article(slug)));
    expect(groups).toHaveLength(1);
    expect(groups[0].stories.map(s => s.slug)).toEqual(['one', 'two', 'three', 'four']);
    expect(groups[0].location).toEqual(location);
  });
  it('does not fill an empty archive with stale demo stories', () => {
    expect(buildGlobeLocations([])).toEqual([]);
  });
  it('combines automatic and editorial coordinates for the same city', () => {
    const groups = buildGlobeLocations([article('one', { location: { ...location, label: 'Hanoi', countryCode: 'VN', lat: 21.0285, lon: 105.8542, precision: 'city' } }), article('two', { location: { ...location, label: 'Hanoi, Vietnam', countryCode: 'VN', lat: 21.03, lon: 105.85, precision: 'city' } })]);
    expect(groups).toHaveLength(1);
    expect(groups[0].stories).toHaveLength(2);
  });
  it('keeps distinct places, source evidence, local covers and article dates', () => {
    const groups = buildGlobeLocations([article('one'), article('tokyo', { location: { ...location, label: 'Tokyo', lat: 35.68, lon: 139.76, countryCode: 'JP', precision: 'city' } })], { one: '/cover.jpg' });
    expect(groups).toHaveLength(2);
    expect(groups[0].stories[0].cover).toBe('/cover.jpg');
    expect(groups[0].stories[0].publishedAt).toBe('2026-12-09T00:00:00.000Z');
    expect(groups[1].stories[0].evidence.sourceUrl).toBe('https://example.com/report');
  });
});
