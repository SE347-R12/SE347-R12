import { describe, expect, it } from 'vitest';
import {
  DEFAULT_EXPLORER_STATE,
  paginateArticles,
  parseExplorerState,
  serializeExplorerState,
} from '../src/lib/newsExplorerState.ts';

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
