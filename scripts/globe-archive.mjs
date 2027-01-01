import fs from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import places from '../src/data/globe-places.json' with { type: 'json' };
import { isReadableInFull } from '../src/lib/articleAvailability.mjs';
import { ArticleSchema, stripHtml } from './crawl-utils.mjs';
import { applyEditorialMetadata, loadArticleMetadata, validateStoryLocation } from './editorial-metadata.mjs';

export const GLOBE_WINDOW_DAYS = 14;
const DAY = 86_400_000;
const escape = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const patterns = places.map(place => ({
  ...place,
  pattern: new RegExp(`(?<![\\p{L}\\p{N}])(?:${place.aliases.map(escape).join('|')})(?![\\p{L}\\p{N}])`, 'u'),
}));

/** Names that contain a place without reporting from it. */
const maskNames = text => text.replace(/\b(?:New York Times|Washington Post|Sydney Morning Herald|London Times|Paris Hilton|Jack London|Washington state|(?:US|U\.S\.) magazine)\b/g, '');

/** The first two real paragraphs, where a report says where it happened. */
function leadText(html = '') {
  return [...html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)]
    .map(match => stripHtml(match[1])).filter(text => text.length > 60).slice(0, 2).join(' ');
}

/**
 * Body copy names places in passing, so the lead only counts when it mentions a single city,
 * no other country, and says "in/at/near <city>".
 */
function locateInLead(article, sourceUrl) {
  const text = maskNames(leadText(article.bodyHtml));
  const matches = patterns.filter(place => place.pattern.test(text));
  const cities = matches.filter(place => place.precision === 'city');
  if (cities.length !== 1 || matches.some(place => place.countryCode !== cities[0].countryCode)) return null;
  const { label, countryCode, lat, lon, precision, aliases } = cities[0];
  const placed = new RegExp(`\\b(?:in|at|near|outside)\\s+(?:${aliases.map(escape).join('|')})(?![\\p{L}\\p{N}])`, 'u');
  const sentence = text.split(/(?<=[.!?])\s+/).find(part => placed.test(part));
  if (!sentence) return null;
  return { label, countryCode, lat, lon, precision, method: 'text-match', evidence: { text: sentence, sourceUrl } };
}

/** Match explicit proper place names. Multiple locations are left for editorial review. */
export function locateStory(article) {
  const sourceUrl = article.originalUrl;
  if (typeof sourceUrl !== 'string' || !/^https?:\/\//.test(sourceUrl)) return null;
  for (const [field, text] of [['title', article.title], ['excerpt', article.excerpt]]) {
    if (!text) continue;
    const reporting = maskNames(text);
    const matches = patterns.filter(place => place.pattern.test(reporting));
    const cities = matches.filter(place => place.precision === 'city');
    const countries = matches.filter(place => place.precision === 'country');
    if (cities.length > 1) return null;
    // A passing country mention in a summary is too weak to create a country marker.
    const selected = cities[0] ?? (field === 'title' && countries.length === 1 ? countries[0] : null);
    if (!selected) {
      if (countries.length > 1) return null;
      continue;
    }
    if (cities.length && countries.some(country => country.countryCode !== selected.countryCode)) return null;
    if (!cities.length) {
      // The headline names only a country; the lead may say which city.
      const lead = locateInLead(article, sourceUrl);
      if (lead?.countryCode === selected.countryCode) return lead;
    }
    const { label, countryCode, lat, lon, precision } = selected;
    return { label, countryCode, lat, lon, precision, method: 'text-match', evidence: { text, sourceUrl } };
  }
  return locateInLead(article, sourceUrl);
}

export function enrichGlobeStory(article, metadata = {}) {
  const normalized = applyEditorialMetadata(article, metadata);
  // An explicit invalid/null override is an editorial exclusion.
  if (metadata[article.slug] && 'location' in metadata[article.slug]) return normalized;
  const existing = validateStoryLocation(normalized.location);
  const location = existing && existing.method !== 'text-match' ? existing : locateStory(normalized);
  const { location: _old, ...rest } = normalized;
  return location ? { ...rest, location } : rest;
}

/** Store complete records so retained pins always have a generated article route. */
export function buildGlobeArchive(fresh, previous, metadata = {}, now = Date.now()) {
  const bySlug = new Map();
  const byUrl = new Set();
  const seen = new Set();
  for (const article of [...fresh, ...previous]) {
    if (seen.has(article.slug)) continue;
    seen.add(article.slug);
    const date = Date.parse(article.publishedAt);
    if (!Number.isFinite(date) || date > now + DAY || date < now - GLOBE_WINDOW_DAYS * DAY) continue;
    const parsed = ArticleSchema.safeParse(enrichGlobeStory(article, metadata));
    if (!parsed.success || !parsed.data.location || byUrl.has(parsed.data.originalUrl)) continue;
    bySlug.set(parsed.data.slug, parsed.data);
    byUrl.add(parsed.data.originalUrl);
  }
  const buckets = new Map();
  for (const article of [...bySlug.values()].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))) {
    const key = `${article.location.lat},${article.location.lon}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(article);
  }
  // Round robin preserves geographic diversity without letting one city fill the archive.
  const result = [];
  for (let round = 0; round < 4 && result.length < 180; round++) {
    for (const bucket of buckets.values()) {
      if (result.length >= 180) break;
      if (bucket[round]) result.push(bucket[round]);
    }
  }
  return result.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
}

export async function updateGlobeArchive(fresh, previousArticles = [], file = 'src/data/globe-archive.json') {
  let previous = [];
  // Teasers saved before the newsroom rule must not hold slots that readable stories need.
  try { previous = JSON.parse(await fs.readFile(file, 'utf8')).filter(isReadableInFull); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  const archive = buildGlobeArchive(fresh, [...previousArticles, ...previous], loadArticleMetadata());
  await fs.writeFile(file, JSON.stringify(archive, null, 2) + '\n', 'utf8');
  console.log(`[globe] Retained ${archive.length} articles at ${new Set(archive.map(a => a.location.lat + ',' + a.location.lon)).size} locations (14 days).`);
  return archive;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const articles = JSON.parse(await fs.readFile(process.argv[2] || 'src/data/articles.json', 'utf8'));
  await updateGlobeArchive(articles);
}
