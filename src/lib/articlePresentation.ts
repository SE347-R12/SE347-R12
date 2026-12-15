import { parseHTML } from 'linkedom';
import type { UnifiedArticle } from './news';
import { findPublisherPreviewLink } from './articleAvailability.mjs';

type Story = Pick<UnifiedArticle, 'slug' | 'excerpt' | 'image' | 'bodyHtml'>;
const normalize = (text: string) => text.replace(/\s+/g, ' ').trim();

// The publisher serves this same archive photograph under two different filenames.
const stockholmPhoto = 'https://i1-english.vnecdn.net/2026/12/08/sweden-seraphim-toll-thumb-150-7869-4452-1796719125.jpg';
const stockholmCover = 'https://i1-english.vnecdn.net/2026/12/08/swedenseraphimtollthumb1500x90-5660-5347-1796719125.jpg';

function photoIdentity(src: string) {
  const canonical = src.replace(/^https:\/\/vcdn1-english\.vnecdn\.net\//, 'https://i1-english.vnecdn.net/');
  if (canonical.startsWith('https://i1-english.vnecdn.net/')) {
    const path = canonical.split('?')[0];
    return path === stockholmPhoto ? stockholmCover : path;
  }
  return src;
}

/** Transform the sanitized wire copy at build time, leaving the archive unchanged. */
export function prepareArticleBody(story: Story) {
  const html = story.bodyHtml || '';
  if (!html) return { html, captionHtml: '' };
  const { document } = parseHTML(`<html><body>${html}</body></html>`);
  const body = document.body;
  let changed = false;
  let captionHtml = '';
  const publisherLink = findPublisherPreviewLink(body);
  if (publisherLink) {
    publisherLink.remove();
    changed = true;
  }
  const lastParagraph = [...body.querySelectorAll('p')].at(-1);
  if (lastParagraph && /^Brief dispatch from .+\. Open the original link below for the complete story\.$/.test(normalize(lastParagraph.textContent))) {
    lastParagraph.remove();
    changed = true;
  }
  const intro = body.querySelector('p');
  if (intro && !intro.closest('table, figure, blockquote') && !intro.querySelector('img, video, audio')
    && normalize(intro.textContent) === normalize(story.excerpt) && story.excerpt.trim()) {
    intro.remove();
    changed = true;
  }
  const image = body.querySelector('img');
  const src = image?.getAttribute('src');
  if (image && src && story.image && photoIdentity(src) === photoIdentity(story.image)) {
    const frame = image.closest('figure, table[data-widget="obj"]');
    image.remove();
    changed = true;
    // Move the full attribution (including links) only for a single-photo frame.
    // Multi-photo or mixed-content frames retain their own captions in situ.
    if (frame && !frame.querySelector('img, video, audio, iframe, svg')) {
      const caption = frame.querySelector('figcaption, tr:nth-child(2) td');
      if (caption && normalize(frame.textContent) === normalize(caption.textContent)) {
        captionHtml = caption.innerHTML;
        frame.remove();
      } else if (!normalize(frame.textContent)) {
        frame.remove();
      }
    }
  }
  return { html: changed ? body.innerHTML : html, captionHtml };
}
