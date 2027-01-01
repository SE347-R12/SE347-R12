import { parseHTML } from 'linkedom';
import { removeBlockedImages } from './articleImages.mjs';

/** Below this, the wire copy is a caption, an audio blurb or a page footer, not a story. */
export const MIN_READABLE_CHARACTERS = 400;

// Publisher page furniture that survives extraction: share/details panels, audio players, icons.
// Without the publisher's stylesheet, inline SVG icons stretch to the full column width.
const PUBLISHER_WIDGETS = [
  '.wp-block-nasa-blocks-credits-and-details',
  '.social-icons',
  '#headlineaudio',
  'article[aria-label="audio-module"]',
  'svg',
  'nav',
  // NASA: menus, tags, social accounts, "keep exploring" cards and previous/next links.
  '.hds-secondary-navigation-wrapper',
  '.wp-block-nasa-blocks-article-intro',
  '.hds-topic-cards',
  '.hds-related-articles',
  '.hds-content-lists',
  '.hds-social-media',
  '.wp-block-nasa-blocks-listicle',
  '.wp-block-nasa-blocks-related-link',
  '.wp-block-smd-block-next-prev',
  '.article-tags',
  // Space.com: quiz slots and "expand image" icons.
  '.kwizly-quiz',
  '.expand-button',
  // NPR: timestamp bar, carousel dots and links to other stories.
  '#story-meta',
  'ol[role="presentation"]',
  'div[id^="res"]:has([data-metrics-ga4*="story_recirculation_click"])',
].join(', ');

const BOILERPLATE = [
  /\(Image credit:[^)]*\)/gi,
  /NPR does not offer or accept money for coverage or interviews\..*?does not represent NPR\./gi,
];

/** Remove publisher widgets in place. Returns whether anything changed. */
export function removePublisherWidgets(body) {
  const widgets = [...body.querySelectorAll(PUBLISHER_WIDGETS)];
  // Al Jazeera drops a list of other stories into the middle of the text, without any class name.
  for (const heading of body.querySelectorAll('section > h2')) {
    if (heading.textContent.trim() === 'Recommended Stories') widgets.push(heading.parentElement);
  }
  widgets.forEach(widget => widget.remove());
  return widgets.length > 0;
}

/** Recognize a publisher's terminal RSS teaser link, leaving ordinary body links alone. */
export function findPublisherPreviewLink(body) {
  const paragraphs = [...body.querySelectorAll('p')];
  let ending = body.textContent.trimEnd();
  // Ars Technica appends a link to its comment section after the teaser link.
  if (paragraphs.at(-1)?.textContent.trim() === 'Comments' && paragraphs.at(-1).querySelector('a')) {
    paragraphs.pop();
    ending = ending.replace(/Comments$/, '').trimEnd();
  }
  const last = paragraphs.at(-1);
  const link = last?.firstElementChild;
  if (link?.localName !== 'a' || last.childElementCount !== 1) return null;
  const text = link.textContent.trim();
  if (last.textContent.trim() !== text || !ending.endsWith(text)) return null;
  return /^read (?:the )?full (?:story|article)(?: (?:at|on) .+)?\.?$/i.test(text) ? last : null;
}

const parseBody = html => parseHTML(`<html><body>${html}</body></html>`).document.body;

export function isPublisherPreview(html) {
  if (typeof html !== 'string' || !/read (?:the )?full (?:story|article)/i.test(html)) return false;
  return Boolean(findPublisherPreviewLink(parseBody(html)));
}

/**
 * Newsroom rule: only publish crawled stories that can be read to the end on AstraPress.
 * The crawler flag alone is not enough, since some feeds label a teaser as full content.
 */
export function isReadableInFull({ hasFullContent, bodyHtml }) {
  if (!hasFullContent || !bodyHtml || isPublisherPreview(bodyHtml)) return false;
  const body = parseBody(bodyHtml);
  removePublisherWidgets(body);
  // A photo caption is not a story once its photo cannot be shown.
  removeBlockedImages(body);
  const text = BOILERPLATE.reduce((copy, pattern) => copy.replace(pattern, ''), body.textContent.replace(/\s+/g, ' '));
  return text.trim().length >= MIN_READABLE_CHARACTERS;
}
