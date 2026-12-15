import { parseHTML } from 'linkedom';

/** Recognize a publisher's terminal RSS teaser link, leaving ordinary body links alone. */
export function findPublisherPreviewLink(body) {
  const containers = [...body.querySelectorAll('p')];
  const last = containers.at(-1);
  const link = last?.firstElementChild;
  if (link?.localName !== 'a' || last.childElementCount !== 1) return null;
  const text = link.textContent.trim();
  if (last.textContent.trim() !== text || !body.textContent.trimEnd().endsWith(text)) return null;
  return /^read the full (?:story|article) (?:at|on) .+\.?$/i.test(text) ? last : null;
}

export function isPublisherPreview(html) {
  if (typeof html !== 'string' || !/read the full (?:story|article)/i.test(html)) return false;
  const { document } = parseHTML(`<html><body>${html}</body></html>`);
  return Boolean(findPublisherPreviewLink(document.body));
}
