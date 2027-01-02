import { expect, it } from 'vitest';
import { findHotStory, selectTodayStories } from '../src/lib/todayStories.ts';

const now = Date.parse('2027-01-02T07:00:00Z');
const story = (slug, category, hoursAgo, extra = {}) => ({
  slug, category, title: slug, source: 'NASA', image: '/a.jpg', hasFullContent: true,
  publishedAt: new Date(now - hoursAgo * 3_600_000), ...extra,
});

it('keeps the last 24 hours and takes turns between desks', () => {
  const result = selectTodayStories([
    story('w1', 'world', 1), story('w2', 'world', 2), story('w3', 'world', 3),
    story('s1', 'science', 20), story('old', 'culture', 25), story('future', 'world', -1),
  ], now);
  expect(result.map(item => item.slug)).toEqual(['w1', 's1', 'w2', 'w3']);
  expect(selectTodayStories([story('old', 'world', 30)], now)).toEqual([]);
});

it('leads with the story most newsrooms cover, counting each newsroom once', () => {
  const flood = (slug, source, title, extra) => story(slug, 'world', 5, { source, title, ...extra });
  const items = [
    story('newest', 'science', 1, { title: 'Quiet galaxy photographed' }),
    flood('bbc', 'BBC News', 'Jakarta flood forces thousands out'),
    flood('bbc-asia', 'BBC Asia', 'Jakarta flood: the pictures'),
    flood('npr', 'NPR World', 'Why the Jakarta flood was so bad', { image: null }),
  ];
  expect(findHotStory(items).slug).toBe('bbc');
  expect(selectTodayStories(items, now)[0].slug).toBe('bbc');
  expect(findHotStory(items.slice(0, 3))).toBeUndefined();
});
