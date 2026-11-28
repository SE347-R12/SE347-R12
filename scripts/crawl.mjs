import fs from 'node:fs/promises';
import path from 'node:path';
import Parser from 'rss-parser';
import {
  ArticleSchema,
  escapeHtml,
  estimateReadingTime,
  extractImageFromRssItem,
  extractReadableArticle,
  makeUniqueSlug,
  mapWithConcurrency,
  mergeAndBalanceArticles,
  safeHttpUrl,
  safeIsoDate,
  sanitizeHtml,
  stripHtml,
  upgradeImageUrl,
} from './crawl-utils.mjs';
import { cache3DCovers } from './cache-3d-covers.mjs';
import { httpGetJson, httpGetText } from './http-client.mjs';

const ROOT_DIR = process.cwd();
const DATA_DIR = path.join(ROOT_DIR, 'src', 'data');
const ARTICLES_PATH = path.join(DATA_DIR, 'articles.json');
const META_PATH = path.join(DATA_DIR, 'crawl-meta.json');

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const parser = new Parser({
  timeout: 10000,
  headers: {
    'User-Agent': BROWSER_UA,
    Accept: 'application/rss+xml, application/xml, text/xml, */*',
  },
  customFields: {
    item: [
      ['media:thumbnail', 'mediaThumbnail'],
      ['media:content', 'mediaContent'],
    ],
  },
});

async function fetchJson(url, timeoutMs = 10000) {
  return httpGetJson(url, {
    timeoutMs,
    headers: {
      'User-Agent': BROWSER_UA,
      Accept: 'application/json',
    },
  });
}

async function fetchFullPageHtml(url, timeoutMs = 5500) {
  return httpGetText(url, {
    timeoutMs,
    headers: {
      'User-Agent': BROWSER_UA,
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7',
    },
  });
}

async function crawlRssFeed({
  url,
  source,
  category,
  sourceLang,
  limit = 10,
  extractFullPage = true,
}) {
  const xml = await httpGetText(url, {
    timeoutMs: 9000,
    headers: {
      'User-Agent': BROWSER_UA,
      Accept: 'application/rss+xml, application/xml, text/xml, */*',
    },
  });
  const feed = await parser.parseString(xml);
  const items = (feed.items || []).slice(0, limit);

  const built = await mapWithConcurrency(items, 3, async (item) => {
    const originalUrl = safeHttpUrl(item.link || item.guid);
    const title = stripHtml(item.title || '');
    if (!originalUrl || title.length < 4) return null;

    const rawDesc = item.contentSnippet || stripHtml(item.content || item.description || '');
    const excerpt = (rawDesc || title).slice(0, 280);
    let image = upgradeImageUrl(safeHttpUrl(extractImageFromRssItem(item)));

    const richRssHtml = item['content:encoded'] || item.content || '';
    const richPlain = stripHtml(richRssHtml);
    const isGenuineFullRss =
      richPlain.length >= 320 &&
      !/^\s*<a[^>]*>\s*<img\b/i.test(richRssHtml) &&
      (/<p\b/i.test(richRssHtml) || richPlain.length >= 600);

    let bodyHtml = '';
    let hasFullContent = false;

    if (isGenuineFullRss) {
      bodyHtml = sanitizeHtml(richRssHtml);
      hasFullContent = true;
    } else if (extractFullPage) {
      try {
        const rawPage = await fetchFullPageHtml(originalUrl, 5500);
        const extracted = extractReadableArticle(rawPage, originalUrl);
        if (extracted) {
          bodyHtml = extracted.bodyHtml;
          hasFullContent = true;
          if (extracted.ogImage) {
            image = extracted.ogImage;
          } else if (!image && extracted.leadImage) {
            image = extracted.leadImage;
          }
        }
      } catch {
        // Gracefully fall back to RSS excerpt
      }
    }

    if (!bodyHtml) {
      bodyHtml = `<p>${escapeHtml(excerpt)}</p><p>Tóm tắt nhanh từ <strong>${escapeHtml(source)}</strong>. Nhấn nút bên dưới để mở toàn văn tại trang gốc.</p>`;
    }

    const slug = makeUniqueSlug(title, originalUrl);
    return {
      id: slug,
      slug,
      title,
      excerpt,
      bodyHtml,
      hasFullContent,
      category,
      source,
      sourceLang,
      author: stripHtml(item.creator || item.author || source) || source,
      publishedAt: safeIsoDate(item.isoDate || item.pubDate),
      image,
      originalUrl,
      readingTime: estimateReadingTime(bodyHtml),
      featured: false,
    };
  });

  return built.filter(Boolean);
}

async function crawlDevTo() {
  const list = await fetchJson('https://dev.to/api/articles?per_page=14&top=7');
  if (!Array.isArray(list)) return [];

  const built = await mapWithConcurrency(list, 4, async (item) => {
    const originalUrl = safeHttpUrl(item.url);
    const title = stripHtml(item.title || '');
    if (!originalUrl || title.length < 4) return null;

    let bodyHtml = '';
    let hasFullContent = false;
    if (item.id) {
      try {
        const detail = await fetchJson(`https://dev.to/api/articles/${item.id}`, 8000);
        if (detail?.body_html && stripHtml(detail.body_html).length >= 200) {
          bodyHtml = sanitizeHtml(detail.body_html);
          hasFullContent = true;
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
    return {
      id: slug,
      slug,
      title,
      excerpt,
      bodyHtml,
      hasFullContent,
      category: 'technology',
      source: 'DEV Community',
      sourceLang: 'en',
      author: item.user?.name || 'DEV Author',
      publishedAt: safeIsoDate(item.published_at),
      image: upgradeImageUrl(safeHttpUrl(item.cover_image || item.social_image)),
      originalUrl,
      readingTime: Number(item.reading_time_minutes) || estimateReadingTime(bodyHtml),
      featured: false,
    };
  });

  return built.filter(Boolean);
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
  const apiKey = process.env.GUARDIAN_API_KEY;
  if (!apiKey) return [];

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
    const hasFullContent = stripHtml(rawBody).length >= 260;
    const bodyHtml = hasFullContent ? sanitizeHtml(rawBody) : `<p>${escapeHtml(excerpt)}</p>`;

    const slug = makeUniqueSlug(title, originalUrl);
    results.push({
      id: slug,
      slug,
      title,
      excerpt,
      bodyHtml,
      hasFullContent,
      category: mapGuardianCategory(item.sectionId),
      source: 'The Guardian',
      sourceLang: 'en',
      author: stripHtml(item.fields?.byline || 'The Guardian Staff') || 'The Guardian Staff',
      publishedAt: safeIsoDate(item.webPublicationDate),
      image: upgradeImageUrl(safeHttpUrl(item.fields?.thumbnail)),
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
        bodyHtml: `<p>${escapeHtml(excerpt)}</p>`,
        hasFullContent: false,
        category: section === 'technology' ? 'technology' : 'world',
        source: 'New York Times',
        sourceLang: 'en',
        author: stripHtml(item.byline || 'NYT Staff') || 'NYT Staff',
        publishedAt: safeIsoDate(item.published_date),
        image: upgradeImageUrl(safeHttpUrl(media?.url)),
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
    // Việt Nam
    {
      label: 'VnExpress Tin mới',
      fn: () =>
        crawlRssFeed({
          url: 'https://vnexpress.net/rss/tin-moi-nhat.rss',
          source: 'VnExpress',
          category: 'vietnam',
          sourceLang: 'vi',
          limit: 10,
        }),
    },
    {
      label: 'VnExpress Kinh doanh',
      fn: () =>
        crawlRssFeed({
          url: 'https://vnexpress.net/rss/kinh-doanh.rss',
          source: 'VnExpress Kinh doanh',
          category: 'vietnam',
          sourceLang: 'vi',
          limit: 8,
        }),
    },
    {
      label: 'Tuổi Trẻ Tin mới',
      fn: () =>
        crawlRssFeed({
          url: 'https://tuoitre.vn/rss/tin-moi-nhat.rss',
          source: 'Tuổi Trẻ',
          category: 'vietnam',
          sourceLang: 'vi',
          limit: 10,
        }),
    },
    {
      label: 'Tuổi Trẻ Kinh doanh',
      fn: () =>
        crawlRssFeed({
          url: 'https://tuoitre.vn/rss/kinh-doanh.rss',
          source: 'Tuổi Trẻ Kinh doanh',
          category: 'vietnam',
          sourceLang: 'vi',
          limit: 8,
        }),
    },
    {
      label: 'Dân Trí Thời sự',
      fn: () =>
        crawlRssFeed({
          url: 'https://dantri.com.vn/rss/home.rss',
          source: 'Dân Trí',
          category: 'vietnam',
          sourceLang: 'vi',
          limit: 10,
        }),
    },
    {
      label: 'Dân Trí Kinh doanh',
      fn: () =>
        crawlRssFeed({
          url: 'https://dantri.com.vn/rss/kinh-doanh.rss',
          source: 'Dân Trí Kinh doanh',
          category: 'vietnam',
          sourceLang: 'vi',
          limit: 8,
        }),
    },

    // Công nghệ
    {
      label: 'VnExpress Số hóa',
      fn: () =>
        crawlRssFeed({
          url: 'https://vnexpress.net/rss/so-hoa.rss',
          source: 'VnExpress Số hóa',
          category: 'technology',
          sourceLang: 'vi',
          limit: 10,
        }),
    },
    {
      label: 'Tuổi Trẻ Nhịp sống số',
      fn: () =>
        crawlRssFeed({
          url: 'https://tuoitre.vn/rss/nhip-song-so.rss',
          source: 'Tuổi Trẻ Công nghệ',
          category: 'technology',
          sourceLang: 'vi',
          limit: 10,
        }),
    },
    {
      label: 'Dân Trí Công nghệ',
      fn: () =>
        crawlRssFeed({
          url: 'https://dantri.com.vn/rss/cong-nghe.rss',
          source: 'Dân Trí Công nghệ',
          category: 'technology',
          sourceLang: 'vi',
          limit: 10,
        }),
    },
    {
      label: 'Thanh Niên Công nghệ',
      fn: () =>
        crawlRssFeed({
          url: 'https://thanhnien.vn/rss/cong-nghe.rss',
          source: 'Thanh Niên Công nghệ',
          category: 'technology',
          sourceLang: 'vi',
          limit: 8,
        }),
    },
    {
      label: 'Ars Technica',
      fn: () =>
        crawlRssFeed({
          url: 'https://feeds.arstechnica.com/arstechnica/index',
          source: 'Ars Technica',
          category: 'technology',
          sourceLang: 'en',
          limit: 14,
          extractFullPage: false,
        }),
    },
    {
      label: 'The Verge',
      fn: () =>
        crawlRssFeed({
          url: 'https://www.theverge.com/rss/index.xml',
          source: 'The Verge',
          category: 'technology',
          sourceLang: 'en',
          limit: 10,
          extractFullPage: false,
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
          extractFullPage: false,
        }),
    },

    // Thế giới
    {
      label: 'VnExpress Thế giới',
      fn: () =>
        crawlRssFeed({
          url: 'https://vnexpress.net/rss/the-gioi.rss',
          source: 'VnExpress Thế giới',
          category: 'world',
          sourceLang: 'vi',
          limit: 10,
        }),
    },
    {
      label: 'Tuổi Trẻ Thế giới',
      fn: () =>
        crawlRssFeed({
          url: 'https://tuoitre.vn/rss/the-gioi.rss',
          source: 'Tuổi Trẻ Thế giới',
          category: 'world',
          sourceLang: 'vi',
          limit: 10,
        }),
    },
    {
      label: 'Dân Trí Thế giới',
      fn: () =>
        crawlRssFeed({
          url: 'https://dantri.com.vn/rss/the-gioi.rss',
          source: 'Dân Trí Thế giới',
          category: 'world',
          sourceLang: 'vi',
          limit: 10,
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
          limit: 10,
          extractFullPage: false,
        }),
    },

    // Khoa học
    {
      label: 'VnExpress Khoa học',
      fn: () =>
        crawlRssFeed({
          url: 'https://vnexpress.net/rss/khoa-hoc.rss',
          source: 'VnExpress Khoa học',
          category: 'science',
          sourceLang: 'vi',
          limit: 10,
        }),
    },
    {
      label: 'Tuổi Trẻ Khoa học',
      fn: () =>
        crawlRssFeed({
          url: 'https://tuoitre.vn/rss/khoa-hoc.rss',
          source: 'Tuổi Trẻ Khoa học',
          category: 'science',
          sourceLang: 'vi',
          limit: 10,
        }),
    },
    {
      label: 'Dân Trí Khoa học',
      fn: () =>
        crawlRssFeed({
          url: 'https://dantri.com.vn/rss/khoa-hoc.rss',
          source: 'Dân Trí Khoa học',
          category: 'science',
          sourceLang: 'vi',
          limit: 10,
        }),
    },
    {
      label: 'NASA News',
      fn: () =>
        crawlRssFeed({
          url: 'https://www.nasa.gov/news-release/feed/',
          source: 'NASA',
          category: 'science',
          sourceLang: 'en',
          limit: 8,
          extractFullPage: false,
        }),
    },
    {
      label: 'NPR Science',
      fn: () =>
        crawlRssFeed({
          url: 'https://feeds.npr.org/1007/rss.xml',
          source: 'NPR Science',
          category: 'science',
          sourceLang: 'en',
          limit: 8,
        }),
    },
    {
      label: 'ScienceDaily',
      fn: () =>
        crawlRssFeed({
          url: 'https://www.sciencedaily.com/rss/top/science.xml',
          source: 'ScienceDaily',
          category: 'science',
          sourceLang: 'en',
          limit: 8,
          extractFullPage: false,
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
          limit: 8,
          extractFullPage: false,
        }),
    },

    // Văn hóa & Sáng tạo
    {
      label: 'Tuổi Trẻ Văn hóa',
      fn: () =>
        crawlRssFeed({
          url: 'https://tuoitre.vn/rss/van-hoa.rss',
          source: 'Tuổi Trẻ Văn hóa',
          category: 'culture',
          sourceLang: 'vi',
          limit: 10,
        }),
    },
    {
      label: 'Tuổi Trẻ Giải trí',
      fn: () =>
        crawlRssFeed({
          url: 'https://tuoitre.vn/rss/giai-tri.rss',
          source: 'Tuổi Trẻ Giải trí',
          category: 'culture',
          sourceLang: 'vi',
          limit: 8,
        }),
    },
    {
      label: 'Dân Trí Giải trí',
      fn: () =>
        crawlRssFeed({
          url: 'https://dantri.com.vn/rss/giai-tri.rss',
          source: 'Dân Trí Văn hóa',
          category: 'culture',
          sourceLang: 'vi',
          limit: 10,
        }),
    },
    {
      label: 'Thanh Niên Văn hóa',
      fn: () =>
        crawlRssFeed({
          url: 'https://thanhnien.vn/rss/van-hoa.rss',
          source: 'Thanh Niên Văn hóa',
          category: 'culture',
          sourceLang: 'vi',
          limit: 8,
        }),
    },
    {
      label: 'VnExpress Giải trí',
      fn: () =>
        crawlRssFeed({
          url: 'https://vnexpress.net/rss/giai-tri.rss',
          source: 'VnExpress Giải trí',
          category: 'culture',
          sourceLang: 'vi',
          limit: 8,
        }),
    },
    {
      label: 'NPR Arts & Life',
      fn: () =>
        crawlRssFeed({
          url: 'https://feeds.npr.org/1008/rss.xml',
          source: 'NPR Culture',
          category: 'culture',
          sourceLang: 'en',
          limit: 8,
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
          limit: 8,
          extractFullPage: false,
        }),
    },

    { label: 'DEV Community', fn: crawlDevTo },
    { label: 'The Guardian', fn: crawlGuardian },
    { label: 'NYTimes API', fn: crawlNyTimes },
  ];

  const rawCollected = [];

  await mapWithConcurrency(tasks, 5, async (t) => {
    try {
      const items = await t.fn();
      const fullCount = items.filter((a) => a.hasFullContent).length;
      console.log(`[crawler] ${t.label}: fetched ${items.length} items (${fullCount} full-text)`);
      rawCollected.push(...items);
    } catch (err) {
      console.warn(`[crawler] ${t.label}: skipped (${err?.message || err})`);
    }
  });

  const freshValidated = rawCollected.filter((c) => ArticleSchema.safeParse(c).success);

  if (freshValidated.length === 0) {
    console.warn('[crawler] No new articles fetched; keeping existing articles.json intact.');
    process.exit(0);
  }

  let previousList = [];
  try {
    const prevRaw = await fs.readFile(ARTICLES_PATH, 'utf8');
    const parsedPrev = JSON.parse(prevRaw);
    if (Array.isArray(parsedPrev)) previousList = parsedPrev;
  } catch {
    // No previous articles file
  }

  const capped = mergeAndBalanceArticles(freshValidated, previousList, 180, 108);

  const bySource = {};
  const byCategory = {};
  let fullTextArticles = 0;
  for (const item of capped) {
    bySource[item.source] = (bySource[item.source] || 0) + 1;
    byCategory[item.category] = (byCategory[item.category] || 0) + 1;
    if (item.hasFullContent) fullTextArticles++;
  }

  const meta = {
    lastCrawledAt: new Date().toISOString(),
    totalArticles: capped.length,
    fullTextArticles,
    bySource,
    byCategory,
  };

  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(ARTICLES_PATH, JSON.stringify(capped, null, 2) + '\n', 'utf8');
  await fs.writeFile(META_PATH, JSON.stringify(meta, null, 2) + '\n', 'utf8');

  try {
    const manifest = await cache3DCovers(capped, ROOT_DIR);
    console.log(`[crawler] Cached ${Object.keys(manifest).length} same-origin 3D cover images.`);
  } catch (err) {
    console.warn('[crawler] 3D cover cache warning:', err?.message || err);
  }

  console.log(
    `[crawler] Wrote ${capped.length} validated articles (${fullTextArticles} full-text) to src/data/articles.json`
  );
  process.exit(0);
}

run().catch((err) => {
  console.error('[crawler] Fatal error:', err);
  process.exit(1);
});
