import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import Parser from 'rss-parser';
import { z } from 'zod';

const ROOT_DIR = process.cwd();
const DATA_DIR = path.join(ROOT_DIR, 'src', 'data');
const ARTICLES_PATH = path.join(DATA_DIR, 'articles.json');
const META_PATH = path.join(DATA_DIR, 'crawl-meta.json');

const CategoryEnum = z.enum(['technology', 'world', 'science', 'vietnam', 'culture']);

const ArticleSchema = z.object({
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

const parser = new Parser({
  timeout: 10000,
  headers: {
    'User-Agent': 'AstraPress-SE347-Bot/1.0 (+https://astrapress-se347.netlify.app)',
    Accept: 'application/rss+xml, application/xml, text/xml, */*',
  },
  customFields: {
    item: [
      ['media:thumbnail', 'mediaThumbnail'],
      ['media:content', 'mediaContent'],
    ],
  },
});

function decodeHtmlEntities(input = '') {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function stripHtml(html = '') {
  return decodeHtmlEntities(html.replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizeHtml(html = '') {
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

function escapeHtml(text = '') {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function toAsciiSlug(text = '') {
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

function makeUniqueSlug(title, url) {
  const hash = crypto.createHash('sha1').update(url).digest('hex').slice(0, 6);
  return `${toAsciiSlug(title)}-${hash}`;
}

function safeIsoDate(value) {
  if (!value) return new Date().toISOString();
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return new Date().toISOString();
  return parsed.toISOString();
}

function estimateReadingTime(textOrHtml = '') {
  const words = stripHtml(textOrHtml).split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

function extractImageFromRssItem(item) {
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

function safeHttpUrl(url) {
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

async function fetchJson(url, timeoutMs = 10000) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      'User-Agent': 'AstraPress-SE347-Bot/1.0',
      Accept: 'application/json',
    },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return res.json();
}

async function crawlRssFeed({ url, source, category, sourceLang, limit = 8 }) {
  const feed = await parser.parseURL(url);
  const items = (feed.items || []).slice(0, limit);
  const results = [];

  for (const item of items) {
    const originalUrl = safeHttpUrl(item.link || item.guid);
    const title = stripHtml(item.title || '');
    if (!originalUrl || title.length < 4) continue;

    const rawDesc = item.contentSnippet || stripHtml(item.content || item.description || '');
    const excerpt = (rawDesc || title).slice(0, 280);
    const richHtml = item['content:encoded'] || '';
    const bodyHtml =
      richHtml && stripHtml(richHtml).length > excerpt.length + 40
        ? sanitizeHtml(richHtml)
        : `<p>${escapeHtml(excerpt)}</p><p>Bản tin được tổng hợp tự động từ <strong>${escapeHtml(source)}</strong> qua hệ thống GitHub Actions Crawler của AstraPress. Bạn có thể đọc toàn văn bài viết gốc ở liên kết bên dưới.</p>`;

    const slug = makeUniqueSlug(title, originalUrl);
    results.push({
      id: slug,
      slug,
      title,
      excerpt,
      bodyHtml,
      category,
      source,
      sourceLang,
      author: stripHtml(item.creator || item.author || source) || source,
      publishedAt: safeIsoDate(item.isoDate || item.pubDate),
      image: safeHttpUrl(extractImageFromRssItem(item)),
      originalUrl,
      readingTime: estimateReadingTime(bodyHtml),
      featured: false,
    });
  }
  return results;
}

async function crawlDevTo() {
  const list = await fetchJson('https://dev.to/api/articles?per_page=8&top=7');
  if (!Array.isArray(list)) return [];

  const results = [];
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    const originalUrl = safeHttpUrl(item.url);
    const title = stripHtml(item.title || '');
    if (!originalUrl || title.length < 4) continue;

    let bodyHtml = '';
    if (i < 4 && item.id) {
      try {
        const detail = await fetchJson(`https://dev.to/api/articles/${item.id}`, 8000);
        if (detail?.body_html) {
          bodyHtml = sanitizeHtml(detail.body_html);
        }
      } catch {
        // Fallback to description below
      }
    }

    const excerpt = stripHtml(item.description || title).slice(0, 280) || title;
    if (!bodyHtml) {
      bodyHtml = `<p>${escapeHtml(excerpt)}</p>`;
    }

    const slug = makeUniqueSlug(title, originalUrl);
    results.push({
      id: slug,
      slug,
      title,
      excerpt,
      bodyHtml,
      category: 'technology',
      source: 'DEV Community',
      sourceLang: 'en',
      author: item.user?.name || 'DEV Author',
      publishedAt: safeIsoDate(item.published_at),
      image: safeHttpUrl(item.cover_image || item.social_image),
      originalUrl,
      readingTime: Number(item.reading_time_minutes) || estimateReadingTime(bodyHtml),
      featured: false,
    });
  }
  return results;
}

function mapGuardianCategory(sectionId = '') {
  const s = sectionId.toLowerCase();
  if (s.includes('tech')) return 'technology';
  if (s.includes('science') || s.includes('environment')) return 'science';
  if (s.includes('culture') || s.includes('film') || s.includes('art') || s.includes('music')) {
    return 'culture';
  }
  return 'world';
}

async function crawlGuardian() {
  const apiKey = process.env.GUARDIAN_API_KEY || 'test';
  const url = `https://content.guardianapis.com/search?api-key=${encodeURIComponent(apiKey)}&show-fields=headline,trailText,body,thumbnail,byline&page-size=8&order-by=newest`;
  const data = await fetchJson(url);
  const items = data?.response?.results;
  if (!Array.isArray(items)) return [];

  const results = [];
  for (const item of items) {
    const originalUrl = safeHttpUrl(item.webUrl);
    const title = stripHtml(item.fields?.headline || item.webTitle || '');
    if (!originalUrl || title.length < 4) continue;

    const excerpt = stripHtml(item.fields?.trailText || title).slice(0, 280) || title;
    const rawBody = item.fields?.body || '';
    const bodyHtml =
      stripHtml(rawBody).length > 60
        ? sanitizeHtml(rawBody)
        : `<p>${escapeHtml(excerpt)}</p>`;

    const slug = makeUniqueSlug(title, originalUrl);
    results.push({
      id: slug,
      slug,
      title,
      excerpt,
      bodyHtml,
      category: mapGuardianCategory(item.sectionId),
      source: 'The Guardian',
      sourceLang: 'en',
      author: stripHtml(item.fields?.byline || 'The Guardian Staff') || 'The Guardian Staff',
      publishedAt: safeIsoDate(item.webPublicationDate),
      image: safeHttpUrl(item.fields?.thumbnail),
      originalUrl,
      readingTime: estimateReadingTime(bodyHtml),
      featured: false,
    });
  }
  return results;
}

async function crawlNyTimes() {
  const apiKey = process.env.NYTIMES_API_KEY;
  if (!apiKey) return [];

  const sections = ['technology', 'world'];
  const results = [];

  for (const section of sections) {
    const url = `https://api.nytimes.com/svc/topstories/v2/${section}.json?api-key=${encodeURIComponent(apiKey)}`;
    const data = await fetchJson(url);
    const items = (data?.results || []).slice(0, 6);

    for (const item of items) {
      const originalUrl = safeHttpUrl(item.url);
      const title = stripHtml(item.title || '');
      if (!originalUrl || title.length < 4) continue;

      const excerpt = stripHtml(item.abstract || title).slice(0, 280) || title;
      const media = Array.isArray(item.multimedia)
        ? item.multimedia.find((m) => m.format === 'Super Jumbo') || item.multimedia[0]
        : null;

      const slug = makeUniqueSlug(title, originalUrl);
      results.push({
        id: slug,
        slug,
        title,
        excerpt,
        bodyHtml: `<p>${escapeHtml(excerpt)}</p><p>Tổng hợp từ The New York Times Top Stories API (${escapeHtml(section)}).</p>`,
        category: section === 'technology' ? 'technology' : 'world',
        source: 'New York Times',
        sourceLang: 'en',
        author: stripHtml(item.byline || 'NYT Staff') || 'NYT Staff',
        publishedAt: safeIsoDate(item.published_date),
        image: safeHttpUrl(media?.url),
        originalUrl,
        readingTime: 2,
        featured: false,
      });
    }
  }
  return results;
}

async function run() {
  const tasks = [
    {
      label: 'VnExpress Số hóa',
      fn: () =>
        crawlRssFeed({
          url: 'https://vnexpress.net/rss/so-hoa.rss',
          source: 'VnExpress Số hóa',
          category: 'technology',
          sourceLang: 'vi',
          limit: 8,
        }),
    },
    {
      label: 'VnExpress Khoa học',
      fn: () =>
        crawlRssFeed({
          url: 'https://vnexpress.net/rss/khoa-hoc.rss',
          source: 'VnExpress Khoa học',
          category: 'science',
          sourceLang: 'vi',
          limit: 6,
        }),
    },
    {
      label: 'VnExpress Thế giới',
      fn: () =>
        crawlRssFeed({
          url: 'https://vnexpress.net/rss/the-gioi.rss',
          source: 'VnExpress Thế giới',
          category: 'world',
          sourceLang: 'vi',
          limit: 6,
        }),
    },
    {
      label: 'VnExpress Tin mới',
      fn: () =>
        crawlRssFeed({
          url: 'https://vnexpress.net/rss/tin-moi-nhat.rss',
          source: 'VnExpress',
          category: 'vietnam',
          sourceLang: 'vi',
          limit: 8,
        }),
    },
    {
      label: 'BBC Technology',
      fn: () =>
        crawlRssFeed({
          url: 'https://feeds.bbci.co.uk/news/technology/rss.xml',
          source: 'BBC News',
          category: 'technology',
          sourceLang: 'en',
          limit: 6,
        }),
    },
    {
      label: 'BBC World',
      fn: () =>
        crawlRssFeed({
          url: 'https://feeds.bbci.co.uk/news/world/rss.xml',
          source: 'BBC News',
          category: 'world',
          sourceLang: 'en',
          limit: 6,
        }),
    },
    {
      label: 'BBC Science',
      fn: () =>
        crawlRssFeed({
          url: 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml',
          source: 'BBC Science',
          category: 'science',
          sourceLang: 'en',
          limit: 6,
        }),
    },
    {
      label: 'BBC Culture',
      fn: () =>
        crawlRssFeed({
          url: 'https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml',
          source: 'BBC Culture',
          category: 'culture',
          sourceLang: 'en',
          limit: 5,
        }),
    },
    { label: 'DEV Community', fn: crawlDevTo },
    { label: 'The Guardian', fn: crawlGuardian },
    { label: 'NYTimes API', fn: crawlNyTimes },
  ];

  const settled = await Promise.allSettled(tasks.map((t) => t.fn()));
  const rawCollected = [];

  settled.forEach((res, idx) => {
    const label = tasks[idx].label;
    if (res.status === 'fulfilled') {
      console.log(`[crawler] ${label}: fetched ${res.value.length} items`);
      rawCollected.push(...res.value);
    } else {
      console.warn(`[crawler] ${label}: skipped (${res.reason?.message || res.reason})`);
    }
  });

  const seenUrls = new Set();
  const seenSlugs = new Set();
  const validated = [];

  for (const candidate of rawCollected) {
    if (seenUrls.has(candidate.originalUrl) || seenSlugs.has(candidate.slug)) continue;
    const parsed = ArticleSchema.safeParse(candidate);
    if (!parsed.success) continue;
    seenUrls.add(parsed.data.originalUrl);
    seenSlugs.add(parsed.data.slug);
    validated.push(parsed.data);
  }

  if (validated.length === 0) {
    console.warn('[crawler] No new articles fetched; keeping existing articles.json intact.');
    process.exit(0);
  }

  // Preserve previously crawled articles from sources that failed/skipped in this run
  // (e.g., regional RSS feeds blocked from US GitHub Actions runners)
  const freshSources = new Set(validated.map((item) => item.source));
  try {
    const prevRaw = await fs.readFile(ARTICLES_PATH, 'utf8');
    const prevList = JSON.parse(prevRaw);
    if (Array.isArray(prevList)) {
      for (const prev of prevList) {
        if (freshSources.has(prev?.source)) continue;
        if (seenUrls.has(prev?.originalUrl) || seenSlugs.has(prev?.slug)) continue;
        const parsed = ArticleSchema.safeParse(prev);
        if (!parsed.success) continue;
        seenUrls.add(parsed.data.originalUrl);
        seenSlugs.add(parsed.data.slug);
        validated.push(parsed.data);
      }
    }
  } catch {
    // No previous articles file
  }

  validated.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

  const viPool = validated.filter((a) => a.sourceLang === 'vi').slice(0, 18);
  const viIds = new Set(viPool.map((a) => a.id));
  const enPool = validated.filter((a) => !viIds.has(a.id)).slice(0, 48 - viPool.length);
  const capped = [...viPool, ...enPool].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );
  let featuredCount = 0;
  for (const item of capped) {
    if (item.image && featuredCount < 4) {
      item.featured = true;
      featuredCount++;
    } else {
      item.featured = false;
    }
  }

  const bySource = {};
  const byCategory = {};
  for (const item of capped) {
    bySource[item.source] = (bySource[item.source] || 0) + 1;
    byCategory[item.category] = (byCategory[item.category] || 0) + 1;
  }

  const meta = {
    lastCrawledAt: new Date().toISOString(),
    totalArticles: capped.length,
    bySource,
    byCategory,
  };

  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(ARTICLES_PATH, JSON.stringify(capped, null, 2) + '\n', 'utf8');
  await fs.writeFile(META_PATH, JSON.stringify(meta, null, 2) + '\n', 'utf8');

  console.log(`[crawler] Wrote ${capped.length} validated articles to src/data/articles.json`);
  process.exit(0);
}

run().catch((err) => {
  console.error('[crawler] Fatal error:', err);
  process.exit(1);
});
