import { describe, expect, it } from 'vitest';
import { prepareArticleBody } from '../src/lib/articlePresentation.ts';
import { speechTimeline, voiceLabel, voicesFor } from '../src/lib/speechChunks.ts';

const render = bodyHtml => prepareArticleBody({ slug: 'x', excerpt: 'S', image: null, bodyHtml, originalUrl: 'https://dev.to/devteam/story' }).html;

describe('publisher embeds', () => {
  it('turns a DEV post embed into one card without reactions, tags or avatars', () => {
    const html = render(`<p>Before</p><div class="ltag__link--embedded"><div class="crayons-story"><a href="/post" class="crayons-story__hidden-navigation-link">Title</a>
      <div class="crayons-story__meta"><img src="https://a.test/avatar.png"><a href="/ben" class="crayons-story__secondary">Ben</a><time>Feb 18 '26</time></div>
      <h2 class="crayons-story__title"><a href="/post">Title</a></h2><div class="crayons-story__tags"><a href="/t/news">#news</a></div><span>460 reactions</span></div></div>`);
    expect(html).toContain("<p class=\"embed-card-label\">Ben · Feb 18 '26</p>");
    expect(html).toContain('href="https://dev.to/post"');
    expect(html).not.toMatch(/#news|460|avatar|crayons/);
  });

  it('keeps a callout with its text and leaves ordinary stories untouched', () => {
    const html = render('<p><a href="#close">Skip to the end</a></p><div class="crayons-card c-embed"><h2><a name="close" href="#close"> </a>Close</h2><p>Join us.</p><a href="https://a.test" class="crayons-btn">Join</a></div>');
    expect(html).toBe('<p><a href="#close">Skip to the end</a></p><div class="embed-card"><h2 id="close">Close</h2><p>Join us.</p><a href="https://a.test" class="embed-button">Join</a></div>');
    const plain = '<p>Text</p><img src="https://a.test/photo.jpg" width="800">';
    expect(render(plain)).toBe(plain);
  });

  it('replaces a raw AI session log with a link to the story', () => {
    const html = render(`<p>Text</p><div class="ltag-agent-session">${'log '.repeat(999)}</div>`);
    expect(html).not.toContain('log log');
    expect(html).toContain('href="https://dev.to/devteam/story"');
  });
});

describe('listening choices', () => {
  it('lists only voices for the story language with short names', () => {
    const voices = [
      { name: 'Microsoft Aria Online (Natural) - English (United States)', lang: 'en-US' },
      { name: 'Microsoft An - Vietnamese (Vietnam)', lang: 'vi-VN' },
      { name: 'Google UK English Female', lang: 'en-GB' },
    ];
    expect(voicesFor(voices, 'en').map(voiceLabel)).toEqual(['Aria (Natural) · US', 'Google UK English Female']);
  });

  it('shortens the estimated time at a higher speed', () => {
    expect(speechTimeline(['x'.repeat(150)], 2)[1]).toBe(speechTimeline(['x'.repeat(150)])[1] / 2);
  });
});
