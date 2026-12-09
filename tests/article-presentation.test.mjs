import { describe, expect, it } from 'vitest';
import { prepareArticleBody } from '../src/lib/articlePresentation';
import archive from '../src/data/articles.json';

describe('reader presentation', () => {
  it('moves the verified Stockholm photo credit to the cover and omits the repeated intro', () => {
    const story = archive.find(item => item.slug.startsWith('sweden-to-honor-'));
    const result = prepareArticleBody(story);
    expect(result.html).not.toContain(story.excerpt);
    expect(result.html).not.toContain('<img');
    expect(result.captionHtml).toContain('Reuters/Dylan Martinez');
    expect(result.html).toContain('condolence book');
  });

  it('keeps differing intros, unrelated images and subsequent text intact', () => {
    const html = '<p>A different intro</p><figure><img src="/other.jpg"><figcaption>Someone else</figcaption></figure><p>Summary</p>';
    expect(prepareArticleBody({ bodyHtml: html, excerpt: 'Summary', image: '/cover.jpg' }))
      .toMatchObject({ html, captionHtml: '' });
  });

  it('preserves a linked credit and a second independent photograph', () => {
    const html = '<p>Rain &amp; wind.</p><figure><img src="/cover.jpg"><figcaption>Photo: <a href="/credit">A. B.</a></figcaption></figure><img src="/next.jpg">';
    const result = prepareArticleBody({ bodyHtml: html, excerpt: 'Rain & wind.', image: '/cover.jpg' });
    expect(result.captionHtml).toContain('<a href="/credit">A. B.</a>');
    expect(result.html).toBe('<img src="/next.jpg">');
  });
});
