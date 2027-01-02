import { getCollection, type CollectionEntry } from 'astro:content';
import articleMetadataJson from '../data/article-metadata.json';
import { getVerifiedStoryLocation, type StoryLocation } from './storyLocation';
import { pickCoverImage } from './articleImages.mjs';
import { isReadableInFull } from './articleAvailability.mjs';

export type CategorySlug = 'technology' | 'world' | 'science' | 'vietnam' | 'culture';

export interface CategoryMeta {
  slug: CategorySlug;
  label: string;
  labelEn: string;
  description: string;
  accent: string;
}

export const CATEGORIES: CategoryMeta[] = [
  {
    slug: 'technology',
    label: 'Technology',
    labelEn: 'Technology',
    description: 'Web architecture, AI engineering, semiconductors, and global digital shifts.',
    accent: 'text-ink border-ink/25 bg-paper-panel',
  },
  {
    slug: 'world',
    label: 'World',
    labelEn: 'World',
    description: 'International reporting curated from BBC, NPR, Al Jazeera, and The New York Times.',
    accent: 'text-ink border-ink/25 bg-paper-panel',
  },
  {
    slug: 'science',
    label: 'Science',
    labelEn: 'Science',
    description: 'Space exploration, climate science, biotechnology, and open research.',
    accent: 'text-ink border-ink/25 bg-paper-panel',
  },
  {
    slug: 'vietnam',
    label: 'Vietnam',
    labelEn: 'Vietnam',
    description: 'Economy, infrastructure, society, and daily dispatches across Vietnam.',
    accent: 'text-print-accent border-print-accent/30 bg-sheet',
  },
  {
    slug: 'culture',
    label: 'Culture',
    labelEn: 'Culture',
    description: 'Interactive journalism, arts, cinema, creative coding, and global design.',
    accent: 'text-ink border-ink/25 bg-paper-panel',
  },
];

export interface UnifiedArticle {
  id: string;
  slug: string;
  kind: 'editorial' | 'crawled';
  title: string;
  excerpt: string;
  category: CategorySlug;
  source: string;
  sourceLang: 'vi' | 'en';
  author: string;
  publishedAt: Date;
  image: string | null;
  originalUrl: string | null;
  readingTime: number;
  featured: boolean;
  hasFullContent?: boolean;
  bodyHtml?: string;
  editorialEntry?: CollectionEntry<'editorial'>;
  location?: StoryLocation;
}

interface ArticleMetadataOverride {
  category?: CategorySlug;
  location?: StoryLocation;
}

const VALID_CATEGORY_SLUGS = new Set<CategorySlug>([
  'technology',
  'world',
  'science',
  'vietnam',
  'culture',
]);

const metadataOverrides = articleMetadataJson as Record<string, ArticleMetadataOverride>;

function applyMetadataOverride(article: UnifiedArticle): UnifiedArticle {
  const override = metadataOverrides[article.slug];
  const category =
    override?.category && VALID_CATEGORY_SLUGS.has(override.category)
      ? override.category
      : article.category;

  const rawLocation = override && 'location' in override ? override.location : article.location;
  const verifiedLocation = getVerifiedStoryLocation({ location: rawLocation });

  if (verifiedLocation) {
    return { ...article, category, location: verifiedLocation };
  }
  const { location: _removed, ...rest } = article;
  return { ...rest, category };
}

export function getCategoryMeta(slug: string): CategoryMeta {
  return CATEGORIES.find((c) => c.slug === slug) || CATEGORIES[0];
}

export async function getAllUnifiedArticles(): Promise<UnifiedArticle[]> {
  const [editorialEntries, currentEntries, archiveEntries] = await Promise.all([
    getCollection('editorial'),
    getCollection('articles'),
    getCollection('globeArchive'),
  ]);
  // Keep complete article routes for retained pins, while the fresh feed wins duplicates.
  const retained = archiveEntries.filter(entry => entry.data.publishedAt.getTime() >= Date.now() - 14 * 86_400_000);
  const bySlug = new Map<string, CollectionEntry<'articles'> | CollectionEntry<'globeArchive'>>(retained.map(entry => [entry.data.slug, entry]));
  for (const entry of currentEntries) {
    const archived = bySlug.get(entry.data.slug);
    if (archived && archived.data.publishedAt > entry.data.publishedAt) continue;
    bySlug.set(entry.data.slug, { ...entry, data: { ...entry.data, location: entry.data.location ?? archived?.data.location } });
  }
  // Newsroom rule: a story that only links out to its publisher is never listed or routed.
  const crawledEntries = [...bySlug.values()].filter(entry => isReadableInFull(entry.data));

  const editorialMapped: UnifiedArticle[] = editorialEntries.map((entry) => ({
    id: `editorial-${entry.id}`,
    slug: entry.id.replace(/\.(md|mdx)$/i, ''),
    kind: 'editorial',
    title: entry.data.title,
    excerpt: entry.data.excerpt,
    category: entry.data.category,
    source: entry.data.source,
    sourceLang: entry.data.sourceLang,
    author: entry.data.author,
    publishedAt: entry.data.publishedAt,
    image: entry.data.image,
    originalUrl: null,
    readingTime: entry.data.readingTime,
    featured: entry.data.featured,
    hasFullContent: true,
    editorialEntry: entry,
    location: entry.data.location,
  }));

  const crawledMapped: UnifiedArticle[] = crawledEntries.map((entry) => ({
    id: entry.id,
    slug: entry.data.slug,
    kind: 'crawled',
    title: entry.data.title,
    excerpt: entry.data.excerpt,
    category: entry.data.category,
    source: entry.data.source,
    sourceLang: entry.data.sourceLang,
    author: entry.data.author,
    publishedAt: entry.data.publishedAt,
    image: pickCoverImage(entry.data),
    originalUrl: entry.data.originalUrl,
    readingTime: entry.data.readingTime,
    featured: entry.data.featured,
    hasFullContent: entry.data.hasFullContent,
    bodyHtml: entry.data.bodyHtml,
    location: entry.data.location,
  }));

  const combined = [...editorialMapped, ...crawledMapped].map(applyMetadataOverride);
  combined.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());
  const seenSlugs = new Set<string>();
  const seenUrls = new Set<string>();
  return combined.filter(article => {
    if (seenSlugs.has(article.slug) || (article.originalUrl && seenUrls.has(article.originalUrl))) return false;
    seenSlugs.add(article.slug);
    if (article.originalUrl) seenUrls.add(article.originalUrl);
    return true;
  });
}

let visibleCategories: Promise<CategoryMeta[]> | undefined;

/** Desks that have stories. An empty desk keeps its page but is left out of the menus. Cached because every page asks. */
export function getVisibleCategories(): Promise<CategoryMeta[]> {
  return visibleCategories ??= getAllUnifiedArticles().then(articles => {
    const filled = new Set(articles.map(article => article.category));
    return CATEGORIES.filter(category => filled.has(category.slug));
  });
}

export function formatDateVi(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}
