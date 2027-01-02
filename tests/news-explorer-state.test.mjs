import { describe, expect, it } from 'vitest';
import {
  DEFAULT_EXPLORER_STATE,
  filterExplorerArticles,
  paginateArticles,
  parseExplorerState,
  serializeExplorerState,
  sortExplorerArticles,
} from '../src/lib/newsExplorerState.ts';

const ARTICLE = {
  slug: 'a', kind: 'crawled', title: 'Title', excerpt: 'Text', category: 'world', source: 'BBC News',
  publishedAt: 0, readingTime: 2, image: '/a.jpg', hasVideo: false,
};
const SOURCES = ['BBC News', 'DEV Community', 'VnExpress International'];

describe('newsExplorerState', () => {
  it('parses defaults and rejects invalid page, category, and source values', () => {
    expect(parseExplorerState(new URLSearchParams(''), SOURCES)).toEqual(DEFAULT_EXPLORER_STATE);

    expect(
      parseExplorerState(
        new URLSearchParams('category=unknown&source=Ghost&page=-1&saved=0'),
        SOURCES
      )
    ).toEqual(DEFAULT_EXPLORER_STATE);

    expect(
      parseExplorerState(new URLSearchParams('page=abc'), SOURCES).page
    ).toBe(1);
    expect(
      parseExplorerState(new URLSearchParams('page=2.5'), SOURCES).page
    ).toBe(1);
    expect(
      parseExplorerState(new URLSearchParams('page=0'), SOURCES).page
    ).toBe(1);
  });

  it('round-trips Unicode and & queries and omits default values from URL', () => {
    const state = {
      category: 'world',
      source: 'BBC News',
      country: 'VN',
      query: 'Việt Nam & AI',
      page: 2,
      saved: true,
      when: 'today',
      length: 'short',
      media: 'video',
      sort: 'quick',
    };
    const serialized = serializeExplorerState(state);
    expect(serialized.toString()).toContain('category=world');
    expect(serialized.toString()).toContain('saved=1');
    expect(serialized.toString()).toContain('page=2');

    const parsed = parseExplorerState(new URLSearchParams(serialized.toString()), SOURCES, ['VN', 'JP']);
    expect(parsed).toEqual(state);
    expect(parseExplorerState(new URLSearchParams('country=BR'), SOURCES, ['VN']).country).toBe('all');

    expect(serializeExplorerState(DEFAULT_EXPLORER_STATE).toString()).toBe('');
  });

  it('filters by age, length and media, and ignores unknown option values', () => {
    expect(parseExplorerState(new URLSearchParams('when=tomorrow&sort=random'), SOURCES)).toEqual(DEFAULT_EXPLORER_STATE);
    const now = Date.parse('2027-01-02T07:00:00Z');
    const item = { ...ARTICLE, publishedAt: now - 2 * 86_400_000, readingTime: 5, image: null, hasVideo: true };
    const match = patch => filterExplorerArticles([item], { ...DEFAULT_EXPLORER_STATE, ...patch }, new Set(), now).matching.length === 1;
    expect([match({}), match({ when: 'today' }), match({ when: '3d' })]).toEqual([true, false, true]);
    expect([match({ length: 'short' }), match({ length: 'medium' }), match({ length: 'long' })]).toEqual([false, true, false]);
    expect([match({ media: 'photo' }), match({ media: 'video' })]).toEqual([false, true]);
  });

  it('counts what each filter value would give with the other filters kept', () => {
    const items = [
      { ...ARTICLE, slug: 'de', countryCode: 'DE', category: 'science', hasVideo: true },
      { ...ARTICLE, slug: 'in', countryCode: 'IN' },
      { ...ARTICLE, slug: 'us', countryCode: 'US', hasVideo: true, source: 'NASA' },
    ];
    const run = (patch, saved = []) => filterExplorerArticles(items, { ...DEFAULT_EXPLORER_STATE, ...patch }, new Set(saved), 0);

    const video = run({ media: 'video' });
    expect(video.matching.map(item => item.slug)).toEqual(['de', 'us']);
    expect(video.counts.country).toEqual({ all: 2, DE: 1, US: 1 });
    expect(video.counts.category).toEqual({ all: 2, science: 1, world: 1 });
    expect(video.counts.media).toEqual({ any: 3, photo: 3, video: 2 });

    const german = run({ media: 'video', country: 'DE' });
    expect(german.counts.country).toEqual({ all: 2, DE: 1, US: 1 });
    expect(german.counts.category).toEqual({ all: 1, science: 1 });
    expect(run({ query: 'nasa' }).counts.source).toEqual({ all: 1, NASA: 1 });
    expect(run({ saved: true }, ['in']).counts.country).toEqual({ all: 1, IN: 1 });
  });

  it('sorts without changing the original list', () => {
    const items = [{ id: 'new', publishedAt: 3, readingTime: 9 }, { id: 'mid', publishedAt: 2, readingTime: 2 }, { id: 'old', publishedAt: 1, readingTime: 2 }];
    const ids = sort => sortExplorerArticles(items, sort).map(item => item.id);
    expect([ids('newest'), ids('oldest'), ids('quick')]).toEqual([['new', 'mid', 'old'], ['old', 'mid', 'new'], ['mid', 'old', 'new']]);
  });

  it('paginates 0, 1, 18, 19 items and clamps out-of-range page numbers cleanly', () => {
    const empty = paginateArticles([], 3);
    expect(empty).toEqual({ items: [], page: 1, pageCount: 0, total: 0 });

    const one = paginateArticles(['a'], 5);
    expect(one).toEqual({ items: ['a'], page: 1, pageCount: 1, total: 1 });

    const eighteen = paginateArticles(Array.from({ length: 18 }, (_, i) => i), 2);
    expect(eighteen.page).toBe(1);
    expect(eighteen.pageCount).toBe(1);
    expect(eighteen.items).toHaveLength(18);

    const nineteenP2 = paginateArticles(Array.from({ length: 19 }, (_, i) => i), 2);
    expect(nineteenP2.page).toBe(2);
    expect(nineteenP2.pageCount).toBe(2);
    expect(nineteenP2.items).toEqual([18]);

    const clamped = paginateArticles(Array.from({ length: 19 }, (_, i) => i), 999);
    expect(clamped.page).toBe(2);
    expect(clamped.items).toEqual([18]);
  });
});
