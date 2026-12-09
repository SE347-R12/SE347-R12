export type StoryLocationPrecision = 'country' | 'city' | 'landmark';

export interface StoryLocation {
  label: string;
  countryCode: string;
  lat: number;
  lon: number;
  precision: StoryLocationPrecision;
  evidence: {
    text: string;
    sourceUrl: string;
  };
}

const VALID_PRECISIONS = new Set<StoryLocationPrecision>(['country', 'city', 'landmark']);

function isValidHttpUrl(value: unknown): value is string {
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

export function getVerifiedStoryLocation(
  article: { location?: StoryLocation | null } | null | undefined
): StoryLocation | null {
  const raw = article?.location as Record<string, unknown> | null | undefined;
  if (!raw || typeof raw !== 'object') return null;

  const label = typeof raw.label === 'string' ? raw.label.trim() : '';
  const countryCode = typeof raw.countryCode === 'string' ? raw.countryCode.trim().toUpperCase() : '';
  const lat = raw.lat;
  const lon = raw.lon;
  const precision = raw.precision as StoryLocationPrecision;
  const evidence = raw.evidence as Record<string, unknown> | undefined;

  if (!label || !/^[A-Z]{2}$/.test(countryCode)) return null;
  if (typeof lat !== 'number' || !Number.isFinite(lat) || lat < -90 || lat > 90) return null;
  if (typeof lon !== 'number' || !Number.isFinite(lon) || lon < -180 || lon > 180) return null;
  if (!VALID_PRECISIONS.has(precision)) return null;
  if (!evidence || typeof evidence !== 'object') return null;

  const evidenceText = typeof evidence.text === 'string' ? evidence.text.trim() : '';
  if (!evidenceText || !isValidHttpUrl(evidence.sourceUrl)) return null;

  return {
    label,
    countryCode,
    lat,
    lon,
    precision,
    evidence: {
      text: evidenceText,
      sourceUrl: evidence.sourceUrl.trim(),
    },
  };
}
