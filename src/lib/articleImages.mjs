import { parseHTML } from 'linkedom';

// NPR's newer image CDN answers 403 "configured to block access from your country" in Vietnam.
const BLOCKED_HOSTS = new Set(['npr.brightspotcdn.com']);

/** Whether readers in Vietnam can load this URL as a picture. */
export function isViewableImage(url) {
  if (typeof url !== 'string' || !url) return false;
  if (url.startsWith('/')) return true;
  // A lazy-loading template such as "photo.jpg?s={width}" is not a picture address.
  if (/\{\w+\}/.test(url)) return false;
  try {
    const { protocol, hostname, pathname } = new URL(url);
    return /^https?:$/.test(protocol) && !BLOCKED_HOSTS.has(hostname) && !pathname.startsWith('/embed/');
  } catch {
    return false;
  }
}

/** The publisher cover when it works, otherwise the first usable picture inside the story. */
export function pickCoverImage({ image, bodyHtml }) {
  if (isViewableImage(image)) return image;
  if (!bodyHtml || !/<img\b/i.test(bodyHtml)) return null;
  const { document } = parseHTML(`<html><body>${bodyHtml}</body></html>`);
  for (const picture of document.querySelectorAll('img')) {
    const width = Number(picture.getAttribute('width') || Infinity);
    const src = picture.getAttribute('src');
    if (width >= 300 && /^https?:/.test(src || '') && isViewableImage(src)) return src;
  }
  return null;
}

/** Remove pictures readers cannot load, with their caption when it belongs to nothing else. */
export function removeBlockedImages(body) {
  const blocked = [...body.querySelectorAll('img')].filter(image => !isViewableImage(image.getAttribute('src')));
  for (const image of blocked) {
    const frame = image.closest('figure') ?? closestWithCredit(image, body);
    const captionOnly = frame && frame.textContent.replace(/\s+/g, ' ').trim().length < 700
      && [...frame.querySelectorAll('img')].every(item => blocked.includes(item));
    (captionOnly ? frame : image.closest('picture') ?? image).remove();
  }
  return blocked.length > 0;
}

function closestWithCredit(image, body) {
  for (let node = image.parentElement; node && node !== body; node = node.parentElement) {
    if (node.querySelector('[aria-label="Image credit"]')) return node;
  }
  return null;
}
