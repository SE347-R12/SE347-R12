import { expect, it } from 'vitest';
import { locateStory, enrichGlobeStory, buildGlobeArchive } from '../scripts/globe-archive.mjs';

it('extracts a unique city from a headline and stores the reporting evidence', () => {
  const article = { title: 'Floods hit Hanoi after heavy rain', excerpt: 'Residents evacuate.', originalUrl: 'https://example.com/a' };
  expect(locateStory(article)).toMatchObject({ label: 'Hanoi', countryCode: 'VN', precision: 'city', evidence: { text: article.title, sourceUrl: article.originalUrl } });
  expect(locateStory({ ...article, title: 'Global outlook', source: 'London Times' })).toBeNull();
  expect(locateStory({ ...article, title: 'London and Paris sign deal' })).toBeNull();
  expect(locateStory({ ...article, title: 'Washington Post cuts jobs' })).toBeNull();
  expect(locateStory({ ...article, title: 'Incheon named Asia’s best airport by US magazine', excerpt: 'Annual awards.' })).toBeNull();
  expect(locateStory({ ...article, title: 'Global summit opens', excerpt: 'Last year it was in South Africa.' })).toBeNull();
});

it('uses country precision for a unique country, and never invents its capital', () => {
  expect(locateStory({ title: 'Brazil braces for heavy rain', excerpt: '', originalUrl: 'https://example.com' }))
    .toMatchObject({ label: 'Brazil', precision: 'country', countryCode: 'BR' });
});

it('re-evaluates automatic matches and honors explicit editorial exclusions', () => {
  const article = { slug: 'a', title: 'Brazil braces for heavy rain', excerpt: '', originalUrl: 'https://example.com' };
  const matched = enrichGlobeStory(article);
  expect(enrichGlobeStory({ ...matched, title: 'Global weather outlook' }).location).toBeUndefined();
  expect(enrichGlobeStory(article, { a: { location: null } }).location).toBeUndefined();
});

it('retains located articles outside the feed for fourteen days and keeps new versions', () => {
  const now = Date.parse('2026-12-15T12:00:00Z');
  const article = (slug, day, title = 'Floods hit Hanoi') => ({
    id: slug, slug, title, excerpt: 'Reporting', bodyHtml: '<p>Reporting</p>', category: 'world',
    source: 'News', sourceLang: 'en', author: 'Staff', publishedAt: `2026-12-${day}T00:00:00Z`,
    image: null, originalUrl: `https://example.com/${slug}`, readingTime: 1, featured: false,
  });
  const fresh = article('same', '15', 'Updated reporting from Hanoi');
  const result = buildGlobeArchive([fresh], [article('same', '14'), article('keep', '05'), article('expire', '01')], {}, now);
  expect(result.map(item => item.slug)).toEqual(['same', 'keep']);
  expect(result[0].title).toBe(fresh.title);
  expect(result.every(item => item.bodyHtml && item.location?.evidence.sourceUrl)).toBe(true);
});

it('locates a story from its lead only when the city is unambiguous', () => {
  const lead = (title, text) => locateStory({
    title, excerpt: 'Summary.', originalUrl: 'https://example.com',
    bodyHtml: `<p>${text}</p><p>${'Further reporting without any place name follows here. '.repeat(2)}</p>`,
  });
  const text = 'The minister resigned. Crowds gathered in Hanoi on Friday as officials promised a full review.';
  expect(lead('Crowds gather after resignation', text)).toMatchObject({
    label: 'Hanoi', precision: 'city', evidence: { text: 'Crowds gathered in Hanoi on Friday as officials promised a full review.' },
  });
  expect(lead('Vietnam minister resigns', text)).toMatchObject({ label: 'Hanoi', precision: 'city' });
  expect(lead('Brazil braces for heavy rain', text)).toMatchObject({ countryCode: 'BR', precision: 'country' });
  expect(lead('Crowds gather', 'Hanoi officials promised a full review of the case after the minister resigned on Friday.')).toBeNull();
  expect(lead('Crowds gather', 'Crowds gathered in Hanoi and in Tokyo on Friday as officials promised a full review.')).toBeNull();
});
