import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';

const VALID_CATEGORIES = new Set(['technology', 'world', 'science', 'vietnam', 'culture']);
const VALID_PRECISIONS = new Set(['country', 'city', 'landmark']);

function isValidHttpUrl(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const StoryLocationSchema = z.object({
  label: z.string().trim().min(1),
  countryCode: z.string().trim().regex(/^[A-Z]{2}$/),
  lat: z.number().min(-90).max(90).refine(Number.isFinite, 'Expected finite latitude'),
  lon: z.number().min(-180).max(180).refine(Number.isFinite, 'Expected finite longitude'),
  precision: z.enum(['country', 'city', 'landmark']),
  method: z.enum(['text-match']).optional(),
  evidence: z.object({
    text: z.string().trim().min(1),
    sourceUrl: z
      .string()
      .trim()
      .refine((v) => isValidHttpUrl(v), 'Expected http/https URL'),
  }),
});

export function validateStoryLocation(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const parsed = StoryLocationSchema.safeParse({
    ...raw,
    countryCode: typeof raw.countryCode === 'string' ? raw.countryCode.trim().toUpperCase() : raw.countryCode,
  });
  if (!parsed.success) return null;
  if (!VALID_PRECISIONS.has(parsed.data.precision)) return null;
  return parsed.data;
}

export function loadArticleMetadata(
  filePath = path.join(process.cwd(), 'src', 'data', 'article-metadata.json')
) {
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function applyEditorialMetadata(article, metadataMap = {}) {
  if (!article || typeof article !== 'object') return article;

  const next = { ...article };
  const override = article.slug && metadataMap ? metadataMap[article.slug] : undefined;

  if (override && typeof override === 'object') {
    if (typeof override.category === 'string' && VALID_CATEGORIES.has(override.category)) {
      next.category = override.category;
    }

    if ('location' in override) {
      const verified = validateStoryLocation(override.location);
      if (verified) {
        next.location = verified;
      } else {
        delete next.location;
      }
      return next;
    }
  }

  const existingVerified = validateStoryLocation(next.location);
  if (existingVerified) {
    next.location = existingVerified;
  } else {
    delete next.location;
  }

  return next;
}
