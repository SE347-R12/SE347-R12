import crypto from 'node:crypto';
import { z } from 'zod';

export const CategoryEnum = z.enum(['technology', 'world', 'science', 'vietnam', 'culture']);

export const ArticleSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(3),
  excerpt: z.string().min(1),
  bodyHtml: z.string().min(1),
  category: CategoryEnum,
  source: z.string().min(1),
  sourceLang: z.enum(['vi', 'en']),
  author: z.string().min(1),
  publishedAt: z.iso.datetime(),
  image: z.url().nullable(),
  originalUrl: z.url(),
  readingTime: z.number().int().min(1),
  featured: z.boolean(),
});

export function decodeHtmlEntities(input = '') {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

export function stripHtml(html = '') {
  return decodeHtmlEntities(html.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitizeHtml(html = '') {
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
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

export function safeHttpUrl(url) {
  if (!url || typeof url !== 'string') return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function mergeAndBalanceArticles(
  freshValidated,
  previousList = [],
  cap = 48,
  maxVi = 18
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
    merged.push(parsed.data);
  }

  const freshSources = new Set(merged.map((item) => item.source));
  if (Array.isArray(previousList)) {
    for (const prev of previousList) {
      if (freshSources.has(prev?.source)) continue;
      const parsed = ArticleSchema.safeParse(prev);
      if (!parsed.success) continue;
      if (seenUrls.has(parsed.data.originalUrl) || seenSlugs.has(parsed.data.slug)) continue;
      seenUrls.add(parsed.data.originalUrl);
      seenSlugs.add(parsed.data.slug);
      merged.push(parsed.data);
    }
  }

  merged.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

  const viPool = merged.filter((a) => a.sourceLang === 'vi').slice(0, maxVi);
  const viIds = new Set(viPool.map((a) => a.id));
  const enPool = merged.filter((a) => !viIds.has(a.id)).slice(0, Math.max(0, cap - viPool.length));
  const balanced = [...viPool, ...enPool].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );

  let featuredCount = 0;
  for (const item of balanced) {
    if (item.image && featuredCount < 4) {
      item.featured = true;
      featuredCount++;
    } else {
      item.featured = false;
    }
  }

  return balanced;
}
