import { getCollection, type CollectionEntry } from 'astro:content';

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
    label: 'Công nghệ',
    labelEn: 'Technology',
    description: 'Kiến trúc Web, AI, bán dẫn và xu hướng kỹ thuật số toàn cầu.',
    accent: 'text-sky-400 border-sky-500/40 bg-sky-500/10',
  },
  {
    slug: 'world',
    label: 'Thế giới',
    labelEn: 'World',
    description: 'Bản tin quốc tế tổng hợp đa nguồn từ Guardian, BBC và báo chí thế giới.',
    accent: 'text-amber-400 border-amber-500/40 bg-amber-500/10',
  },
  {
    slug: 'science',
    label: 'Khoa học',
    labelEn: 'Science',
    description: 'Khám phá vũ trụ, năng lượng sạch, công nghệ sinh học và dữ liệu mở.',
    accent: 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10',
  },
  {
    slug: 'vietnam',
    label: 'Việt Nam',
    labelEn: 'Vietnam',
    description: 'Nhịp sống kinh tế, xã hội và chuyển đổi số trong nước.',
    accent: 'text-rose-400 border-rose-500/40 bg-rose-500/10',
  },
  {
    slug: 'culture',
    label: 'Văn hóa & Sáng tạo',
    labelEn: 'Culture',
    description: 'Creative Coding, báo chí tương tác 3D và nghệ thuật thiết kế số.',
    accent: 'text-purple-400 border-purple-500/40 bg-purple-500/10',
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
}

export function getCategoryMeta(slug: string): CategoryMeta {
  return CATEGORIES.find((c) => c.slug === slug) || CATEGORIES[0];
}

export async function getAllUnifiedArticles(): Promise<UnifiedArticle[]> {
  const [editorialEntries, crawledEntries] = await Promise.all([
    getCollection('editorial'),
    getCollection('articles'),
  ]);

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
    image: entry.data.image,
    originalUrl: entry.data.originalUrl,
    readingTime: entry.data.readingTime,
    featured: entry.data.featured,
    hasFullContent: entry.data.hasFullContent,
    bodyHtml: entry.data.bodyHtml,
  }));

  const combined = [...editorialMapped, ...crawledMapped];
  combined.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());
  return combined;
}

export function formatDateVi(date: Date): string {
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(date);
}
