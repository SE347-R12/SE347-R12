import { describe, expect, it } from 'vitest';
import { selectSectionStories } from '../src/lib/sectionStories';

const story = (slug, image = null) => ({ slug, image, hasFullContent: true });

describe('section front story selection', () => {
  it('promotes a real cover and partitions the page without dropping or repeating stories', () => {
    const items = ['lead', 'a', 'b', 'c', 'd', 'photo', 'archive'].map(slug => story(slug));
    const result = selectSectionStories(items, { lead: '/lead.jpg', photo: '/photo.jpg' });
    expect(result.lead.slug).toBe('lead');
    expect(result.photoBrief.slug).toBe('photo');
    expect(result.briefs.map(item => item.slug)).toEqual(['a', 'b', 'c', 'd']);
    expect(result.archive.map(item => item.slug)).toEqual(['archive']);
  });

  it('keeps the second story in the archive when there are too few stories for a rail', () => {
    const result = selectSectionStories([story('one'), story('two')], {});
    expect(result.briefs).toEqual([]);
    expect(result.photoBrief).toBeUndefined();
    expect(result.archive.map(item => item.slug)).toEqual(['two']);
  });

  it('uses text for a small edition or when no rail story has an image', () => {
    const small = selectSectionStories([story('one', '/one.jpg'), story('two', '/two.jpg'), story('three')], {});
    expect(small.photoBrief).toBeUndefined();
    expect(small.briefs).toHaveLength(2);
    const imageless = selectSectionStories(Array.from({ length: 6 }, (_, index) => story(String(index))), {});
    expect(imageless.photoBrief).toBeUndefined();
    expect(imageless.briefs).toHaveLength(5);
    expect(imageless.archive).toEqual([]);
  });
});
