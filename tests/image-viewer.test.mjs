import { describe, expect, it } from 'vitest';
import { resolveLinkedImage } from '../src/lib/imageViewer.ts';
import { prepareArticleBody } from '../src/lib/articlePresentation.ts';

describe('story pictures', () => {
  it('opens the full-size file and keeps other links reachable', () => {
    expect(resolveLinkedImage('https://www.nasa.gov/a/moon.JPG?w=2048')).toEqual({ full: 'https://www.nasa.gov/a/moon.JPG?w=2048' });
    expect(resolveLinkedImage('https://www.nasa.gov/image-article/moon/')).toEqual({ link: 'https://www.nasa.gov/image-article/moon/' });
    expect(resolveLinkedImage(undefined)).toEqual({});
  });

  it('does not repeat the BBC cover inside the story', () => {
    const photo = size => `https://ichef.bbci.co.uk/ace/${size}/cpsprodpb/4f63/live/00411a80.jpg`;
    const { html, captionHtml } = prepareArticleBody({
      slug: 'x', excerpt: 'Summary', image: photo('branded_news/1200'),
      bodyHtml: `<figure><img src="${photo('standard/1920')}"><figcaption>The ranch (Reuters)</figcaption></figure><p>Text</p>`,
    });
    expect(html).toBe('<p>Text</p>');
    expect(captionHtml).toBe('The ranch (Reuters)');
  });
});
