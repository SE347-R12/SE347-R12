import { expect, it } from 'vitest';
import { selectFrontPage } from '../src/lib/frontPage';

const story = (slug, category, image = 'cover.jpg') => ({ slug, category, image, hasFullContent: true });

it('keeps mapped stories out of the paper and varies the desks beside the lead', () => {
  const pool = [
    story('mapped', 'world'), story('lead', 'world'), story('brief', 'world'),
    story('second', 'science'), story('third', 'culture'), story('second', 'science'),
  ];
  const edition = selectFrontPage(pool, new Set(['mapped']));
  expect(edition.features.map(a => a.slug)).toEqual(['lead', 'second', 'third']);
  expect(edition.briefs.map(a => a.slug)).toEqual(['brief']);
});

it('still presents an article without a photograph in a sparse edition', () => {
  expect(selectFrontPage([story('short', 'world', null)], new Set()).features[0].slug).toBe('short');
  expect(selectFrontPage([], new Set())).toEqual({ features: [], briefs: [] });
});
