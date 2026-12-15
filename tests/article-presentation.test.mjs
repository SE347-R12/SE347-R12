import { describe, expect, it } from 'vitest';
import { prepareArticleBody } from '../src/lib/articlePresentation';
import { isPublisherPreview } from '../src/lib/articleAvailability.mjs';

describe('reader presentation', () => {
  it('detects a publisher teaser and removes its extra call to action from the body', () => {
    const html = '<p>The preview ends here …</p><p><a href="/source">Read the full story at The Verge.</a></p>';
    expect(isPublisherPreview(html)).toBe(true);
    expect(prepareArticleBody({ excerpt: 'A summary', bodyHtml: html, image: null }).html)
      .toBe('<p>The preview ends here …</p>');
    expect(isPublisherPreview(html + '<p>Article continues here.</p>')).toBe(false);
  });
  it('moves the verified Stockholm photo credit to the cover and omits the repeated intro', () => {
    const story = {
      excerpt: 'Sweden will toll the great bell in Stockholm.',
      image: 'https://vcdn1-english.vnecdn.net/2026/12/08/swedenseraphimtollthumb1500x90-5660-5347-1796719125.jpg?w=680&dpr=1',
      bodyHtml: '<p>Sweden will toll the great bell in Stockholm.</p><table data-widget="obj"><tbody><tr><td><img src="https://vcdn1-english.vnecdn.net/2026/12/08/sweden-seraphim-toll-thumb-150-7869-4452-1796719125.jpg?w=680&dpr=2"></td></tr><tr><td>Photo by Reuters/Dylan Martinez</td></tr></tbody></table><p>A condolence book will be available.</p>',
    };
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
