import { describe, expect, it } from 'vitest';
import { isReadableInFull } from '../src/lib/articleAvailability.mjs';
import { isViewableImage } from '../src/lib/articleImages.mjs';
import { prepareArticleBody } from '../src/lib/articlePresentation.ts';

const render = (bodyHtml, title = 'Headline') => prepareArticleBody({ slug: 'x', title, excerpt: 'S', image: null, bodyHtml, originalUrl: 'https://a.test/story' }).html;

describe('publisher page leftovers', () => {
  it('removes menus, related stories and blank ad slots but keeps the reporting', () => {
    expect(render(`<p>First.</p><section><h2>Recommended Stories<!-- --> </h2><span>list of 4 items</span><ul><li><a href="https://a.test/other">Other</a></li></ul></section>
<div style="min-height: 1300px;"> <div class="kwizly-quiz"></div> </div><nav><ul><li><a href="https://a.test/apod">Archive</a></li></ul></nav><div class="hds-topic-cards"><h2>Keep Exploring</h2></div><p>Last.</p>`).replace(/\s*\n\s*/g, ''))
      .toBe('<p>First.</p><p>Last.</p>');
    expect(render('<section><h2>What happened</h2><p>Text.</p></section>')).toBe('<section><h2>What happened</h2><p>Text.</p></section>');
  });

  it('keeps plain HTML only and does not join words when an empty element goes', () => {
    expect(render('<p class="flex absolute" style="color:#fff" data-x="1">one<span> </span>two<b></b></p><h3></h3><div><figure><figcaption></figcaption></figure></div>'))
      .toBe('<p>one two</p>');
    const code = '<pre><code><span>a</span><span>  </span><span>b</span></code></pre>';
    expect(render(code)).toBe(code);
  });

  it('turns dead links into text and keeps working ones', () => {
    expect(render('<p><a href="#">Page 2</a> <a href="#gone">Quiz</a> <a href="#part">Part</a></p><h2 id="part">Part</h2>'))
      .toBe('<p>Page 2 Quiz <a href="#part">Part</a></p><h2 id="part">Part</h2>');
  });

  it('does not repeat the headline', () => {
    expect(render('<header><h1>NASA’s  Plan</h1></header><p>Text.</p>', "NASA's plan")).toBe('<p>Text.</p>');
  });

  it('does not count captions of blocked photos as a story, nor template addresses as pictures', () => {
    const figure = `<figure><img src="https://npr.brightspotcdn.com/a.jpg"><figcaption>${'A long caption. '.repeat(35)}</figcaption></figure>`;
    expect(isReadableInFull({ hasFullContent: true, bodyHtml: figure })).toBe(false);
    expect(isViewableImage('https://media.npr.org/tile.jpg?s={width}')).toBe(false);
  });
});
