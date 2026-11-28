import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mapWithConcurrency } from './crawl-utils.mjs';
import { httpGetBuffer } from './http-client.mjs';

const CATEGORY_ORDER = ['technology', 'world', 'science', 'vietnam', 'culture'];
const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function extFromContentType(contentType = '', imageUrl = '') {
  const ct = contentType.toLowerCase();
  if (ct.includes('png')) return 'png';
  if (ct.includes('webp')) return 'webp';
  if (ct.includes('jpeg') || ct.includes('jpg')) return 'jpg';
  if (/\.png(\?|$)/i.test(imageUrl)) return 'png';
  if (/\.webp(\?|$)/i.test(imageUrl)) return 'webp';
  return 'jpg';
}

export function selectBalancedCoverStories(articles = [], limit = 12) {
  const selected = [];
  const seen = new Set();

  // Round-robin across all 5 categories, prioritizing full-content articles with images
  for (let round = 0; round < 3 && selected.length < limit; round++) {
    for (const cat of CATEGORY_ORDER) {
      if (selected.length >= limit) break;
      const pool = articles.filter((a) => a && a.category === cat && a.image && !seen.has(a.slug));
      const fullFirst = pool.filter((a) => a.hasFullContent);
      const pick = fullFirst[0] || pool[0];
      if (pick) {
        seen.add(pick.slug);
        selected.push(pick);
      }
    }
  }

  for (const item of articles) {
    if (selected.length >= limit) break;
    if (item && item.image && !seen.has(item.slug)) {
      seen.add(item.slug);
      selected.push(item);
    }
  }

  return selected;
}

export async function cache3DCovers(articles, rootDir = process.cwd()) {
  const coversDir = path.join(rootDir, 'public', 'covers-3d');
  const manifestPath = path.join(rootDir, 'src', 'data', 'covers-3d-manifest.json');

  await fs.mkdir(coversDir, { recursive: true });
  await fs.mkdir(path.dirname(manifestPath), { recursive: true });

  // Clean stale cached covers
  const existing = await fs.readdir(coversDir).catch(() => []);
  await Promise.all(
    existing
      .filter((name) => name.startsWith('cover-'))
      .map((name) => fs.unlink(path.join(coversDir, name)).catch(() => {}))
  );

  const selected = selectBalancedCoverStories(articles, 12);
  const manifest = {};

  await mapWithConcurrency(selected, 4, async (article, idx) => {
    const imgUrl = article?.image;
    if (!article?.slug || !imgUrl) return;

    if (imgUrl.startsWith('/')) {
      manifest[article.slug] = imgUrl;
      return;
    }

    try {
      const res = await httpGetBuffer(imgUrl, {
        timeoutMs: 6000,
        maxBytes: 2_500_000,
        headers: {
          'User-Agent': BROWSER_UA,
          Accept: 'image/avif,image/webp,image/png,image/jpeg,*/*;q=0.8',
        },
      });
      if (res.status < 200 || res.status >= 300) return;

      const contentType = String(res.headers['content-type'] || '');
      if (!contentType.toLowerCase().startsWith('image/')) return;

      const buf = res.buffer;
      if (buf.byteLength < 1024 || buf.byteLength > 2_500_000) return;

      const ext = extFromContentType(contentType, imgUrl);
      const filename = `cover-${idx}.${ext}`;
      await fs.writeFile(path.join(coversDir, filename), buf);
      manifest[article.slug] = `/covers-3d/${filename}`;
    } catch {
      // Skip individual failed image download gracefully
    }
  });

  await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  return manifest;
}

const isMain = path.resolve(process.argv[1] || '') === fileURLToPath(import.meta.url);
if (isMain) {
  const rootDir = process.cwd();
  const articlesPath = path.join(rootDir, 'src', 'data', 'articles.json');
  const raw = await fs.readFile(articlesPath, 'utf8');
  const articles = JSON.parse(raw);
  const manifest = await cache3DCovers(articles, rootDir);
  console.log(`[covers-3d] Cached ${Object.keys(manifest).length} cover images to public/covers-3d/`);
}
