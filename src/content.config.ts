import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';

const categorySchema = z.enum(['technology', 'world', 'science', 'vietnam', 'culture']);

const storyLocationSchema = z.object({
  label: z.string(),
  countryCode: z.string(),
  lat: z.number(),
  lon: z.number(),
  precision: z.enum(['country', 'city', 'landmark']),
  method: z.enum(['text-match']).optional(),
  evidence: z.object({
    text: z.string(),
    sourceUrl: z.string(),
  }),
});

const articleSchema = z.object({
    id: z.string(),
    slug: z.string(),
    title: z.string(),
    excerpt: z.string(),
    bodyHtml: z.string(),
    hasFullContent: z.boolean().default(false),
    category: categorySchema,
    source: z.string(),
    sourceLang: z.enum(['vi', 'en']),
    author: z.string(),
    publishedAt: z.coerce.date(),
    image: z.string().nullable(),
    originalUrl: z.string(),
    readingTime: z.number(),
    featured: z.boolean(),
    location: storyLocationSchema.optional(),
  });

const articles = defineCollection({
  loader: file('src/data/articles.json'),
  schema: articleSchema,
});

const globeArchive = defineCollection({
  loader: file('src/data/globe-archive.json'),
  schema: articleSchema,
});

const editorial = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/data/editorial' }),
  schema: z.object({
    title: z.string(),
    excerpt: z.string(),
    category: categorySchema,
    source: z.string().default('AstraPress Editorial'),
    sourceLang: z.enum(['vi', 'en']).default('vi'),
    author: z.string(),
    publishedAt: z.coerce.date(),
    image: z.string().nullable().default(null),
    readingTime: z.number().default(5),
    featured: z.boolean().default(true),
    location: storyLocationSchema.optional(),
  }),
});

const handbook = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './docs/handbook' }),
  schema: z.object({
    title: z.string(),
    order: z.number().int(),
    section: z.string(),
    summary: z.string(),
    readTime: z.number().int().default(5),
    audience: z.string().default('Người mới hoàn toàn'),
  }),
});

export const collections = { articles, globeArchive, editorial, handbook };
