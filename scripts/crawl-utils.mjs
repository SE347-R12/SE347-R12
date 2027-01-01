import { keepVideoEmbeds, parseVideoEmbed } from '../src/lib/videoEmbeds.mjs';
import crypto from 'node:crypto';
import { Readability } from '@mozilla/readability';
import { parseHTML } from 'linkedom';
import { z } from 'zod';
import { StoryLocationSchema } from './editorial-metadata.mjs';

export const CategoryEnum = z.enum(['technology', 'world', 'science', 'vietnam', 'culture']);

export const ArticleSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(3),
  excerpt: z.string().min(1),
  bodyHtml: z.string().min(1),
  hasFullContent: z.boolean().default(false),
  category: CategoryEnum,
  source: z.string().min(1),
  sourceLang: z.enum(['vi', 'en']),
  author: z.string().min(1),
  publishedAt: z.iso.datetime(),
  image: z.url().nullable(),
  originalUrl: z.url(),
  readingTime: z.number().int().min(1),
  featured: z.boolean(),
  location: StoryLocationSchema.optional(),
});

const NAMED_HTML_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  hellip: '…',
  Agrave: 'À',
  Aacute: 'Á',
  Acirc: 'Â',
  Atilde: 'Ã',
  Egrave: 'È',
  Eacute: 'É',
  Ecirc: 'Ê',
  Igrave: 'Ì',
  Iacute: 'Í',
  Ograve: 'Ò',
  Oacute: 'Ó',
  Ocirc: 'Ô',
  Otilde: 'Õ',
  Ugrave: 'Ù',
  Uacute: 'Ú',
  Yacute: 'Ý',
  agrave: 'à',
  aacute: 'á',
  acirc: 'â',
  atilde: 'ã',
  egrave: 'è',
  eacute: 'é',
  ecirc: 'ê',
  igrave: 'ì',
  iacute: 'í',
  ograve: 'ò',
  oacute: 'ó',
  ocirc: 'ô',
  otilde: 'õ',
  ugrave: 'ù',
  uacute: 'ú',
  yacute: 'ý',
  ETH: 'Ð',
  eth: 'ð',
};

export function decodeHtmlEntities(input = '') {
  return input
    .replace(/&([a-zA-Z]+);/g, (full, name) => NAMED_HTML_ENTITIES[name] ?? full)
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)));
}

export function stripHtml(html = '') {
  return decodeHtmlEntities(html.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeHtml(html = '') {
  return keepVideoEmbeds(html)
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    .replace(/<(object|embed|form|input|button)\b[^>]*>.*?<\/\1>/gis, '')
    .replace(/<(object|embed|input)\b[^>]*\/?>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '#')
    .trim();
}

export function escapeHtml(text = '') {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function toAsciiSlug(text = '') {
  const normalized = text
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  return normalized || 'news-article';
}

export function makeUniqueSlug(title, url) {
  const hash = crypto.createHash('sha1').update(url).digest('hex').slice(0, 6);
  return `${toAsciiSlug(title)}-${hash}`;
}

export function safeIsoDate(value) {
  if (!value) return new Date().toISOString();
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return new Date().toISOString();
  return parsed.toISOString();
}

export function estimateReadingTime(textOrHtml = '') {
  const words = stripHtml(textOrHtml).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export function extractImageFromRssItem(item) {
  if (item.enclosure?.url && /^https?:\/\//i.test(item.enclosure.url)) {
    return item.enclosure.url;
  }
  const thumbUrl = item.mediaThumbnail?.$?.url || item.mediaContent?.$?.url;
  if (thumbUrl && /^https?:\/\//i.test(thumbUrl)) {
    return thumbUrl;
  }
  const rawHtml = item.content || item['content:encoded'] || item.description || '';
  const match = rawHtml.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (match && match[1] && /^https?:\/\//i.test(match[1])) {
    return decodeHtmlEntities(match[1]);
  }
  return null;
}

export function safeHttpUrl(url, baseUrl) {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith('data:')) return null;
  try {
    const parsed = baseUrl ? new URL(trimmed, baseUrl) : new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function upgradeImageUrl(url) {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();

    // Do NOT rewrite signed URLs (VnExpress &s= HMAC or Dân Trí base64/hash path)
    if (host.includes('vnecdn.net') || host.includes('dantri.com.vn')) {
      return trimmed;
    }

    if (host === 'ichef.bbci.co.uk') {
      parsed.pathname = parsed.pathname
        .replace(/\/ace\/standard\/(?:240|320|480|624|640|800)\//i, '/ace/standard/1024/')
        .replace(/\/news\/(?:240|320|480|624|640|800)\//i, '/news/1024/');
      return parsed.toString();
    }

    if (host.endsWith('tuoitre.vn')) {
      parsed.pathname = parsed.pathname.replace(/\/thumb_w\/(\d+)\//i, (full, w) =>
        Number(w) < 1200 ? '/thumb_w/1200/' : full
      );
      return parsed.toString();
    }

    if (host === 'media2.dev.to' && parsed.pathname.includes('/dynamic/image/')) {
      parsed.pathname = parsed.pathname.replace(/width=(\d+)/i, (full, w) =>
        Number(w) < 1000 ? 'width=1200' : full
      );
      return parsed.toString();
    }

    return trimmed;
  } catch {
    return trimmed;
  }
}

export function pickLargestSrcsetUrl(srcsetAttr = '') {
  if (!srcsetAttr || typeof srcsetAttr !== 'string') return '';
  const entries = srcsetAttr
    .split(/,\s+/)
    .map((part) => part.trim())
    .filter(Boolean);

  let bestUrl = '';
  let bestScore = -1;

  for (const entry of entries) {
    const tokens = entry.split(/\s+/);
    const url = tokens[0] || '';
    if (!url) continue;
    const descriptor = tokens[1] || '';
    const match = descriptor.match(/^(\d+(?:\.\d+)?)(w|x)$/i);
    let score = 0;
    if (match) {
      const val = Number(match[1]);
      score = match[2].toLowerCase() === 'x' ? val * 1000 : val;
    }
    if (score >= bestScore) {
      bestScore = score;
      bestUrl = url;
    }
  }

  return bestUrl;
}

/**
 * BBC puts each picture in a wrapper beside the text blocks, and Readability drops those wrappers.
 * Rebuild the pictures as plain figures right after the paragraph they follow.
 */
function inlineBbcFigures(document, pageUrl) {
  if (!/(^|\.)bbc\.(co\.uk|com)$/.test(new URL(pageUrl).hostname)) return;
  const article = document.querySelector('article');
  if (!article) return;
  const label = (element) =>
    (element?.textContent ?? '').replace(/\s+/g, ' ').replace(/^\s*Image (source|caption),\s*/i, '').trim();
  const leading = [];
  let anchor = null;
  for (const node of [...article.querySelectorAll('p, h2, ul, ol, figure')]) {
    if (node.localName !== 'figure') {
      if (node.closest('figure')) continue;
      if (!anchor && node.localName !== 'p') continue;
      anchor = node;
      if (node.localName === 'p') while (leading.length) node.before(leading.shift());
      continue;
    }
    const img = node.querySelector('img');
    if (!img || /banner image/i.test(img.getAttribute('alt') || '')) {
      node.remove();
      continue;
    }
    const credit = label(node.querySelector('span[role="text"]'));
    const caption = label(node.querySelector('figcaption'));
    const figure = document.createElement('figure');
    const picture = document.createElement('img');
    for (const name of ['src', 'alt', 'width', 'height']) {
      if (img.getAttribute(name)) picture.setAttribute(name, img.getAttribute(name));
    }
    figure.append(picture);
    if (caption || credit) {
      const line = document.createElement('figcaption');
      line.textContent = caption && credit ? `${caption} (${credit})` : caption || credit;
      figure.append(line);
    }
    node.remove();
    if (anchor) {
      anchor.after(figure);
      anchor = figure;
    } else {
      leading.push(figure);
    }
  }
}

export function extractReadableArticle(rawHtml, pageUrl) {
  if (!rawHtml || typeof rawHtml !== 'string') return null;
  try {
    const { document } = parseHTML(rawHtml);

    const metaOg =
      document.querySelector('meta[property="og:image:secure_url"]')?.getAttribute('content') ||
      document.querySelector('meta[property="og:image"]')?.getAttribute('content') ||
      document.querySelector('meta[name="twitter:image"]')?.getAttribute('content') ||
      '';
    const resolvedOg = safeHttpUrl(metaOg, pageUrl);
    const ogImage = resolvedOg ? upgradeImageUrl(resolvedOg) : null;

    inlineBbcFigures(document, pageUrl);

    const noisySelectors = [
      'script',
      'style',
      'noscript',
      '.box-tinlienquan',
      '.box_brief_info',
      '.related-news',
      '.social-share',
      '.author_mail',
      '.box-comment',
    ];
    for (const sel of noisySelectors) {
      document.querySelectorAll(sel).forEach((el) => {
        if (!el.querySelector('article, .fck_detail')) {
          el.remove();
        }
      });
    }

    document.querySelectorAll('iframe').forEach((frame) => {
      const src = [frame.getAttribute('src'), frame.getAttribute('data-src')].find((url) => url && parseVideoEmbed(url));
      if (src) frame.setAttribute('src', src);
      else frame.remove();
    });

    let leadImage = null;
    document.querySelectorAll('img').forEach((img) => {
      const widthAttr = img.getAttribute('width');
      const heightAttr = img.getAttribute('height');
      const wNum = widthAttr !== null && widthAttr.trim() !== '' ? Number(widthAttr) : NaN;
      const hNum = heightAttr !== null && heightAttr.trim() !== '' ? Number(heightAttr) : NaN;
      if ((Number.isFinite(wNum) && wNum <= 40) || (Number.isFinite(hNum) && hNum <= 40)) {
        img.remove();
        return;
      }

      const rawSrc = img.getAttribute('src') || '';
      const srcsetAttr = img.getAttribute('data-srcset') || img.getAttribute('srcset') || '';
      const largestSrcset = pickLargestSrcsetUrl(srcsetAttr);
      const lazyCandidate =
        img.getAttribute('data-original') ||
        img.getAttribute('data-src') ||
        img.getAttribute('data-lazy-src') ||
        largestSrcset ||
        '';

      let chosen = !rawSrc || rawSrc.startsWith('data:') ? lazyCandidate : rawSrc;
      if (img.getAttribute('data-original')) {
        chosen = img.getAttribute('data-original') || chosen;
      } else if (largestSrcset && chosen === rawSrc) {
        const rawWidthHint = rawSrc.match(/(?:thumb_w|width|w)[/=](\d+)/i);
        const srcsetWidthHint = largestSrcset.match(/(?:thumb_w|width|w)[/=](\d+)|(\d+)w/i);
        const rawW = rawWidthHint ? Number(rawWidthHint[1]) : 0;
        const setW = srcsetWidthHint ? Number(srcsetWidthHint[1] || srcsetWidthHint[2]) : 0;
        if (!rawSrc || (setW > rawW && rawW > 0)) {
          chosen = largestSrcset;
        }
      }

      const resolved = safeHttpUrl(chosen, pageUrl);
      if (
        !resolved ||
        /\/zoom\/\d{1,3}_\d{1,3}/i.test(resolved) ||
        /banner_gg_news|google-news|logo|avatar/i.test(resolved)
      ) {
        img.remove();
        return;
      }

      const finalUrl = upgradeImageUrl(resolved) || resolved;

      img.setAttribute('src', finalUrl);
      img.setAttribute('loading', 'lazy');
      img.setAttribute('decoding', 'async');
      img.setAttribute('referrerpolicy', 'no-referrer');
      img.removeAttribute('srcset');
      img.removeAttribute('data-src');
      img.removeAttribute('data-original');
      img.removeAttribute('data-lazy-src');
      img.removeAttribute('data-srcset');

      if (!leadImage) {
        leadImage = finalUrl;
      }
    });

    document.querySelectorAll('a[href]').forEach((a) => {
      const resolved = safeHttpUrl(a.getAttribute('href'), pageUrl);
      if (resolved) {
        a.setAttribute('href', resolved);
        a.setAttribute('target', '_blank');
        a.setAttribute('rel', 'noopener noreferrer');
      }
    });

    const reader = new Readability(document, { charThreshold: 120 });
    const parsed = reader.parse();
    if (!parsed?.content) return null;

    const cleanedHtml = sanitizeHtml(parsed.content)
      .replace(/<p>\s*(?:&nbsp;|\s|<br\s*\/?>)*<\/p>/gi, '')
      .trim();

    const plainText = stripHtml(cleanedHtml);
    if (plainText.length < 260) return null;

    return {
      bodyHtml: cleanedHtml,
      textLength: plainText.length,
      leadImage,
      ogImage,
    };
  } catch {
    return null;
  }
}

export async function mapWithConcurrency(items, concurrency, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(concurrency, Math.max(1, items.length)) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx], idx);
    }
  });
  await Promise.all(workers);
  return results;
}

/** Stories stay in the newsroom this long after leaving their feed (same window as the globe). */
export const RETENTION_DAYS = 14;
/** Safety limit only: two weeks of readable stories is normally below this. */
export const MAX_ARTICLES = 1200;

const CATEGORY_LIST = ['technology', 'world', 'science', 'vietnam', 'culture'];

export function mergeAndBalanceArticles(
  freshValidated,
  previousList = [],
  cap = MAX_ARTICLES,
  maxVi = 108
) {
  const seenUrls = new Set();
  const seenSlugs = new Set();
  const merged = [];

  for (const item of freshValidated) {
    const parsed = ArticleSchema.safeParse(item);
    if (!parsed.success) continue;
    if (seenUrls.has(parsed.data.originalUrl) || seenSlugs.has(parsed.data.slug)) continue;
    seenUrls.add(parsed.data.originalUrl);
    seenSlugs.add(parsed.data.slug);
    parsed.data.image = parsed.data.image ? upgradeImageUrl(parsed.data.image) : null;
    merged.push(parsed.data);
  }

  const freshSources = new Set(merged.map((item) => item.source));
  const oldest = Date.now() - RETENTION_DAYS * 86_400_000;
  if (Array.isArray(previousList)) {
    for (const prev of previousList) {
      // A source that failed this time keeps its stories; a healthy one lets them age out.
      if (freshSources.has(prev?.source) && !(Date.parse(prev.publishedAt) >= oldest)) continue;
      const parsed = ArticleSchema.safeParse(prev);
      if (!parsed.success) continue;
      if (seenUrls.has(parsed.data.originalUrl) || seenSlugs.has(parsed.data.slug)) continue;
      seenUrls.add(parsed.data.originalUrl);
      seenSlugs.add(parsed.data.slug);
      parsed.data.image = parsed.data.image ? upgradeImageUrl(parsed.data.image) : null;
      merged.push(parsed.data);
    }
  }

  merged.sort((a, b) => {
    const fullDiff = Number(b.hasFullContent) - Number(a.hasFullContent);
    if (fullDiff !== 0) return fullDiff;
    return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
  });

  // 1. Round-robin balanced quota across all 5 categories while honoring maxVi
  const picked = [];
  const pickedIds = new Set();
  let viCount = 0;
  const perCatTarget = Math.max(1, Math.floor(cap / CATEGORY_LIST.length));

  const byCat = Object.fromEntries(
    CATEGORY_LIST.map((cat) => [cat, merged.filter((a) => a.category === cat)])
  );
  const catCursor = Object.fromEntries(CATEGORY_LIST.map((cat) => [cat, 0]));

  for (let round = 0; round < perCatTarget && picked.length < cap; round++) {
    for (const cat of CATEGORY_LIST) {
      if (picked.length >= cap) break;
      const pool = byCat[cat];
      while (catCursor[cat] < pool.length) {
        const candidate = pool[catCursor[cat]++];
        if (pickedIds.has(candidate.id)) continue;
        if (candidate.sourceLang === 'vi' && viCount >= maxVi) continue;
        pickedIds.add(candidate.id);
        if (candidate.sourceLang === 'vi') viCount++;
        picked.push(candidate);
        break;
      }
    }
  }

  // 2. Fill remaining capacity up to cap in priority order while honoring maxVi
  for (const candidate of merged) {
    if (picked.length >= cap) break;
    if (pickedIds.has(candidate.id)) continue;
    if (candidate.sourceLang === 'vi' && viCount >= maxVi) continue;
    pickedIds.add(candidate.id);
    if (candidate.sourceLang === 'vi') viCount++;
    picked.push(candidate);
  }

  const balanced = [...picked].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );

  let featuredCount = 0;
  for (const item of balanced) {
    if (item.image && item.hasFullContent && featuredCount < 4) {
      item.featured = true;
      featuredCount++;
    } else {
      item.featured = false;
    }
  }

  if (featuredCount < 4) {
    for (const item of balanced) {
      if (!item.featured && item.image && featuredCount < 4) {
        item.featured = true;
        featuredCount++;
      }
    }
  }

  return balanced;
}
