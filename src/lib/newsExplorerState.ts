export const DEFAULT_PAGE_SIZE = 18;

export const VALID_EXPLORER_CATEGORIES = new Set([
  'all',
  'editorial',
  'technology',
  'world',
  'science',
  'vietnam',
  'culture',
]);

/** Extra filters. The first value of each list is the default and stays out of the URL. */
export const EXPLORER_OPTIONS = {
  when: ['any', 'today', '3d', '7d'],
  length: ['any', 'short', 'medium', 'long'],
  media: ['any', 'photo', 'video'],
  sort: ['newest', 'oldest', 'quick'],
} as const;

export type ExplorerOption = keyof typeof EXPLORER_OPTIONS;
type ExplorerOptions = { [K in ExplorerOption]: (typeof EXPLORER_OPTIONS)[K][number] };
const OPTION_KEYS = Object.keys(EXPLORER_OPTIONS) as ExplorerOption[];

export interface ExplorerState extends ExplorerOptions {
  category: string;
  source: string;
  country: string;
  query: string;
  page: number;
  saved: boolean;
}

export const DEFAULT_EXPLORER_STATE: ExplorerState = {
  category: 'all',
  source: 'all',
  country: 'all',
  query: '',
  page: 1,
  saved: false,
  when: 'any',
  length: 'any',
  media: 'any',
  sort: 'newest',
};

const WINDOW_DAYS = { any: Infinity, today: 1, '3d': 3, '7d': 7 };

export interface FilterableArticle {
  slug: string;
  kind: string;
  title: string;
  excerpt: string;
  category: string;
  source: string;
  countryCode?: string;
  publishedAt: number;
  readingTime: number;
  image: string | null;
  hasVideo: boolean;
}

const FACETS = ['category', 'source', 'country', 'when', 'length', 'media'] as const;
export type ExplorerFacet = (typeof FACETS)[number];
export type FacetCounts = Record<ExplorerFacet, Record<string, number>>;

/** Every value of each filter that this article belongs to, including the "everything" value. */
function facetValues(item: FilterableArticle, now: number): Record<ExplorerFacet, string[]> {
  const age = now - item.publishedAt;
  const windows = ['today', '3d', '7d'] as const;
  return {
    category: ['all', item.category, ...(item.kind === 'editorial' ? ['editorial'] : [])],
    source: ['all', item.source],
    country: ['all', ...(item.countryCode ? [item.countryCode] : [])],
    when: ['any', ...windows.filter(key => age <= WINDOW_DAYS[key] * 86_400_000)],
    length: ['any', item.readingTime <= 3 ? 'short' : item.readingTime <= 7 ? 'medium' : 'long'],
    media: ['any', ...(item.image ? ['photo'] : []), ...(item.hasVideo ? ['video'] : [])],
  };
}

/**
 * Returns the matching articles, and for every filter value the number of articles
 * the reader would get by choosing it while keeping all the other filters.
 */
export function filterExplorerArticles<T extends FilterableArticle>(
  items: T[],
  state: ExplorerState,
  savedSlugs: ReadonlySet<string>,
  now: number
): { matching: T[]; counts: FacetCounts } {
  const counts: FacetCounts = { category: {}, source: {}, country: {}, when: {}, length: {}, media: {} };
  const q = state.query.trim().toLowerCase();
  const matching = items.filter(item => {
    if (state.saved && !savedSlugs.has(item.slug)) return false;
    if (q && ![item.title, item.excerpt, item.source].some(text => text.toLowerCase().includes(q))) return false;
    const values = facetValues(item, now);
    const failed = FACETS.filter(facet => !values[facet].includes(state[facet]));
    // An article blocked by one filter only would appear if that filter changed.
    if (failed.length > 1) return false;
    for (const facet of failed.length ? failed : FACETS) {
      for (const value of values[facet]) counts[facet][value] = (counts[facet][value] ?? 0) + 1;
    }
    return failed.length === 0;
  });
  return { matching, counts };
}

/** Articles arrive newest first, so the default order needs no work. */
export function sortExplorerArticles<T extends { publishedAt: number; readingTime: number }>(items: T[], sort: ExplorerState['sort']): T[] {
  if (sort === 'oldest') return [...items].sort((a, b) => a.publishedAt - b.publishedAt);
  if (sort === 'quick') return [...items].sort((a, b) => a.readingTime - b.readingTime || b.publishedAt - a.publishedAt);
  return items;
}

function parsePositivePage(raw: string | null): number {
  if (!raw) return 1;
  const trimmed = raw.trim();
  if (!/^[1-9]\d*$/.test(trimmed)) return 1;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : 1;
}

export function parseExplorerState(
  params: URLSearchParams,
  sources: string[],
  countries: string[] = []
): ExplorerState {
  const rawCategory = (params.get('category') || 'all').trim();
  const category = VALID_EXPLORER_CATEGORIES.has(rawCategory) ? rawCategory : 'all';

  const rawSource = params.get('source') || 'all';
  const sourceSet = new Set(sources);
  const source = rawSource !== 'all' && sourceSet.has(rawSource) ? rawSource : 'all';
  const rawCountry = params.get('country')?.toUpperCase() ?? '';
  const country = countries.includes(rawCountry) ? rawCountry : 'all';

  const query = params.get('q') ?? '';
  const page = parsePositivePage(params.get('page'));
  const saved = params.get('saved') === '1';

  const options = Object.fromEntries(OPTION_KEYS.map(key => {
    const allowed: readonly string[] = EXPLORER_OPTIONS[key];
    const raw = params.get(key) ?? '';
    return [key, allowed.includes(raw) ? raw : allowed[0]];
  })) as unknown as ExplorerOptions;

  return { category, source, country, query, page, saved, ...options };
}

export function serializeExplorerState(state: ExplorerState): URLSearchParams {
  const params = new URLSearchParams();
  if (state.category && state.category !== 'all' && VALID_EXPLORER_CATEGORIES.has(state.category)) {
    params.set('category', state.category);
  }
  if (state.source && state.source !== 'all') {
    params.set('source', state.source);
  }
  if (/^[A-Z]{2}$/.test(state.country)) {
    params.set('country', state.country);
  }
  for (const key of OPTION_KEYS) {
    if (state[key] !== EXPLORER_OPTIONS[key][0]) params.set(key, state[key]);
  }
  const normalizedQuery = state.query.trim();
  if (normalizedQuery) {
    params.set('q', state.query);
  }
  if (Number.isInteger(state.page) && state.page > 1) {
    params.set('page', String(state.page));
  }
  if (state.saved) {
    params.set('saved', '1');
  }
  return params;
}

export function paginateArticles<T>(
  items: T[],
  requestedPage: number,
  pageSize = DEFAULT_PAGE_SIZE
): { items: T[]; page: number; pageCount: number; total: number } {
  const safeSize = Number.isInteger(pageSize) && pageSize >= 1 ? pageSize : DEFAULT_PAGE_SIZE;
  const total = items.length;
  if (total === 0) {
    return { items: [], page: 1, pageCount: 0, total: 0 };
  }

  const pageCount = Math.ceil(total / safeSize);
  const normalizedRequested =
    typeof requestedPage === 'number' && Number.isInteger(requestedPage) && requestedPage >= 1
      ? requestedPage
      : 1;
  const page = Math.min(pageCount, normalizedRequested);
  const start = (page - 1) * safeSize;

  return {
    items: items.slice(start, start + safeSize),
    page,
    pageCount,
    total,
  };
}
