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

export interface ExplorerState {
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
};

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

  return { category, source, country, query, page, saved };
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
