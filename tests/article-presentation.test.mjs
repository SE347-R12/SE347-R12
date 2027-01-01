import { describe, expect, it } from 'vitest';
import { prepareArticleBody } from '../src/lib/articlePresentation';
import { isPublisherPreview, isReadableInFull } from '../src/lib/articleAvailability.mjs';

import { pickCoverImage } from '../src/lib/articleImages.mjs';

const longCopy = `<p>${'Reporting readers can finish here. '.repeat(20)}</p>`;

describe('newsroom availability rule', () => {
  it('accepts a complete story and rejects anything the crawler could not read in full', () => {
    expect(isReadableInFull({ hasFullContent: true, bodyHtml: longCopy })).toBe(true);
    expect(isReadableInFull({ hasFullContent: false, bodyHtml: longCopy })).toBe(false);
    expect(isReadableInFull({ hasFullContent: true, bodyHtml: '<p>Just a summary.</p>' })).toBe(false);
  });

  it('rejects a long Ars Technica teaser even when it is flagged as full content', () => {
    const teaser = `${longCopy}<p><a href="/story">Read full article</a></p>\n<p><a href="/story#comments">Comments</a></p>`;
    expect(isPublisherPreview(teaser)).toBe(true);
    expect(isReadableInFull({ hasFullContent: true, bodyHtml: teaser })).toBe(false);
  });

  it('does not count player markup or boilerplate as reporting', () => {
    const player = `<div id="headlineaudio">${longCopy}</div><p>A one-line audio blurb.</p>`;
    expect(isReadableInFull({ hasFullContent: true, bodyHtml: player })).toBe(false);
  });
});

describe('pictures readers in Vietnam can load', () => {
  const blocked = 'https://npr.brightspotcdn.com/dims3/a.webp';

  it('keeps a working cover, otherwise borrows one from the story', () => {
    const bodyHtml = `<img src="${blocked}"><img width="32" src="https://a.test/icon.png"><img src="https://a.test/photo.jpg?w=1&#038;h=2">`;
    expect(pickCoverImage({ image: 'https://a.test/cover.jpg', bodyHtml })).toBe('https://a.test/cover.jpg');
    expect(pickCoverImage({ image: null, bodyHtml })).toBe('https://a.test/photo.jpg?w=1&h=2');
    expect(pickCoverImage({ image: 'https://www.youtube.com/embed/x', bodyHtml: '<p>Text</p>' })).toBeNull();
  });

  it('drops a blocked picture with its credit but never the reporting around it', () => {
    const photo = `<div><picture><img src="${blocked}"></picture><p><span aria-label="Image credit">A. B./NPR</span></p></div>`;
    expect(prepareArticleBody({ excerpt: 'S', image: null, bodyHtml: `${photo}${longCopy}` }).html).toBe(longCopy);
    const mixed = `<div>${photo}${longCopy}${longCopy}<img src="${blocked}"></div>`;
    expect(prepareArticleBody({ excerpt: 'S', image: null, bodyHtml: mixed }).html).toBe(`<div>${longCopy}${longCopy}</div>`);
  });
});

describe('reader presentation', () => {
  it('removes the publisher share panel and its unsized icons', () => {
    const html = `${longCopy}<div class="wp-block-nasa-blocks-credits-and-details"><h2>Share</h2><ul class="social-icons"><li><a href="/x"><svg viewBox="0 0 1200 1227"></svg></a></li></ul></div><p>Contact <a href="/more">us</a><svg></svg></p>`;
    expect(prepareArticleBody({ excerpt: 'A summary', bodyHtml: html, image: null }).html)
      .toBe(`${longCopy}<p>Contact <a href="/more">us</a></p>`);
  });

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
