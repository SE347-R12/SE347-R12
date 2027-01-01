const BLOCKS = 'p, div, section, article, figure, figcaption, h1, h2, h3, h4, h5, h6, ul, ol, li, aside, header, footer, blockquote';
const INLINE = 'a, span, strong, em, b, i';
const MEDIA = 'img, iframe, video, audio, hr, table';

const comparable = text => (text ?? '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();

/**
 * Last step before a story is published, for every source. Publisher classes and inline styles can
 * collide with our own stylesheet or leave blank ad slots, so the body keeps plain HTML only.
 * Returns whether anything changed.
 */
export function tidyMarkup(body, title) {
  let changed = false;
  const targets = new Set([...body.querySelectorAll('a[href^="#"]')].map(link => link.getAttribute('href').slice(1)));

  for (const element of body.querySelectorAll('*')) {
    for (const { name, value } of [...element.attributes]) {
      if (name === 'class') {
        const own = value.split(/\s+/).filter(item => item.startsWith('embed-')).join(' ');
        if (own === value) continue;
        if (own) element.setAttribute('class', own);
        else element.removeAttribute('class');
      } else if (name === 'style' || (name === 'id' && !targets.has(value)) || (name.startsWith('data-') && name !== 'data-widget')) {
        element.removeAttribute(name);
      } else {
        continue;
      }
      changed = true;
    }
  }

  // The page already shows the headline above the story.
  const heading = body.querySelector('h1, h2');
  if (title && heading && comparable(heading.textContent) === comparable(title)) {
    heading.remove();
    changed = true;
  }

  // Links that lead nowhere become plain text.
  const ids = new Set([...body.querySelectorAll('[id]')].map(element => element.id));
  for (const link of body.querySelectorAll('a')) {
    const href = link.getAttribute('href') ?? '';
    if (href && !/^javascript:/i.test(href) && (!href.startsWith('#') || ids.has(href.slice(1)))) continue;
    if (link.id) continue;
    link.replaceWith(...link.childNodes);
    changed = true;
  }

  // Children come after their parents in document order, so the reverse order empties nested shells.
  for (const element of [...body.querySelectorAll(`${BLOCKS}, ${INLINE}`)].reverse()) {
    if (element.textContent.trim() || element.id || element.querySelector(MEDIA) || element.closest('pre, code')) continue;
    if (element.matches(INLINE) && /\s/.test(element.textContent)) element.replaceWith(' ');
    else element.remove();
    changed = true;
  }
  return changed;
}
