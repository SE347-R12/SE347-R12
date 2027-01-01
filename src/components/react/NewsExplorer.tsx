import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_EXPLORER_STATE,
  DEFAULT_PAGE_SIZE,
  paginateArticles,
  parseExplorerState,
  serializeExplorerState,
  type ExplorerState,
} from '../../lib/newsExplorerState';

export interface ExplorerArticle {
  id: string;
  slug: string;
  kind: 'editorial' | 'crawled';
  title: string;
  excerpt: string;
  category: string;
  categoryLabel: string;
  countryCode?: string;
  inHighlights: boolean;
  hasFullContent: boolean;
  source: string;
  sourceLang: 'vi' | 'en';
  author: string;
  publishedLabel: string;
  image: string | null;
  readingTime: number;
}

interface BookmarkEntry {
  slug: string;
  title: string;
  source: string;
}

interface Props {
  articles: ExplorerArticle[];
}

const BOOKMARK_STORAGE_KEY = 'astrapress_bookmarks';

const CATEGORY_TABS = [
  { value: 'all', label: 'All' },
  { value: 'editorial', label: 'Editorial' },
  { value: 'technology', label: 'Technology' },
  { value: 'world', label: 'World' },
  { value: 'science', label: 'Science' },
  { value: 'vietnam', label: 'Vietnam' },
  { value: 'culture', label: 'Culture' },
];

function buildPageWindow(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }
  const pages: Array<number | 'ellipsis'> = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);

  if (left > 2) pages.push('ellipsis');
  for (let p = left; p <= right; p++) {
    pages.push(p);
  }
  if (right < total - 1) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

function buildUrlWithParams(params: URLSearchParams): string {
  const qs = params.toString();
  const hash = window.location.hash || '';
  return qs ? `${window.location.pathname}?${qs}${hash}` : `${window.location.pathname}${hash}`;
}

export default function NewsExplorer({ articles }: Props) {
  const [explorerState, setExplorerState] = useState<ExplorerState>(DEFAULT_EXPLORER_STATE);
  const [bookmarks, setBookmarks] = useState<BookmarkEntry[]>([]);
  const hydratedRef = useRef(false);
  const searchTimerRef = useRef<number | undefined>(undefined);
  const sectionRef = useRef<HTMLElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const sourceSelectId = useId();
  const countrySelectId = useId();
  const queryInputId = useId();

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: articles.length,
      editorial: 0,
      technology: 0,
      world: 0,
      science: 0,
      vietnam: 0,
      culture: 0,
    };
    for (const a of articles) {
      if (a.kind === 'editorial') counts.editorial++;
      if (counts[a.category] !== undefined) counts[a.category]++;
    }
    return counts;
  }, [articles]);

  const sourceOptions = useMemo(() => {
    return Array.from(new Set(articles.map((a) => a.source))).sort((a, b) =>
      a.localeCompare(b, 'en')
    );
  }, [articles]);

  const countryOptions = useMemo(() => {
    const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
    return [...new Set(articles.flatMap(article => article.countryCode ? [article.countryCode] : []))]
      .map(code => ({ code, name: regionNames.of(code) || code }))
      .sort((a, b) => a.name.localeCompare(b.name, 'en'));
  }, [articles]);

  useEffect(() => {
    const loadBookmarks = () => {
      try {
        const raw = localStorage.getItem(BOOKMARK_STORAGE_KEY);
        const parsed = raw ? (JSON.parse(raw) as BookmarkEntry[]) : [];
        if (Array.isArray(parsed)) setBookmarks(parsed.filter(item => item && typeof item.slug === 'string'));
      } catch {
        setBookmarks([]);
      }
    };

    loadBookmarks();
    window.addEventListener('storage', loadBookmarks);
    window.addEventListener('astrapress:bookmarks-changed', loadBookmarks);
    return () => {
      window.removeEventListener('storage', loadBookmarks);
      window.removeEventListener('astrapress:bookmarks-changed', loadBookmarks);
    };
  }, []);

  useEffect(() => {
    const syncFromLocation = () => {
      const parsed = parseExplorerState(
        new URLSearchParams(window.location.search),
        sourceOptions,
        countryOptions.map(option => option.code)
      );
      setExplorerState(parsed);
    };

    syncFromLocation();
    hydratedRef.current = true;

    window.addEventListener('popstate', syncFromLocation);
    return () => {
      window.removeEventListener('popstate', syncFromLocation);
      window.clearTimeout(searchTimerRef.current);
    };
  }, [sourceOptions, countryOptions]);

  const bookmarkedSlugs = useMemo(
    () => new Set(bookmarks.map((b) => b.slug)),
    [bookmarks]
  );

  const persistBookmarks = (next: BookmarkEntry[]) => {
    setBookmarks(next);
    try {
      localStorage.setItem(BOOKMARK_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent('astrapress:bookmarks-changed'));
    } catch {
      // Ignore storage quota issues
    }
  };

  const toggleBookmark = (article: ExplorerArticle) => {
    const exists = bookmarkedSlugs.has(article.slug);
    const updated = exists
      ? bookmarks.filter((b) => b.slug !== article.slug)
      : [{ slug: article.slug, title: article.title, source: article.source }, ...bookmarks];
    persistBookmarks(updated);
  };

  const commitUrl = (nextState: ExplorerState, mode: 'push' | 'replace') => {
    if (!hydratedRef.current || typeof window === 'undefined') return;
    const nextUrl = buildUrlWithParams(serializeExplorerState(nextState));
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextUrl === currentUrl) return;
    if (mode === 'push') {
      window.history.pushState(null, '', nextUrl);
    } else {
      window.history.replaceState(null, '', nextUrl);
    }
  };

  const updateFilterState = (patch: Partial<ExplorerState>) => {
    window.clearTimeout(searchTimerRef.current);
    const next: ExplorerState = {
      ...explorerState,
      ...patch,
      page: 1,
    };
    setExplorerState(next);
    commitUrl(next, 'push');
  };

  const handleQueryChange = (nextQuery: string) => {
    const next: ExplorerState = {
      ...explorerState,
      query: nextQuery,
      page: 1,
    };
    setExplorerState(next);
    window.clearTimeout(searchTimerRef.current);
    searchTimerRef.current = window.setTimeout(() => {
      commitUrl(next, 'replace');
    }, 250);
  };

  const filteredArticles = useMemo(() => {
    const q = explorerState.query.trim().toLowerCase();
    const browsingLatest = explorerState.category === 'all' && explorerState.source === 'all'
      && explorerState.country === 'all' && !q && !explorerState.saved;
    return articles.filter((item) => {
      if (browsingLatest && item.inHighlights) return false;
      if (explorerState.saved && !bookmarkedSlugs.has(item.slug)) return false;
      if (explorerState.category === 'editorial' && item.kind !== 'editorial') return false;
      if (
        explorerState.category !== 'all' &&
        explorerState.category !== 'editorial' &&
        item.category !== explorerState.category
      ) {
        return false;
      }
      if (explorerState.source !== 'all' && item.source !== explorerState.source) return false;
      if (explorerState.country !== 'all' && item.countryCode !== explorerState.country) return false;
      if (
        q &&
        !item.title.toLowerCase().includes(q) &&
        !item.excerpt.toLowerCase().includes(q) &&
        !item.source.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [articles, explorerState, bookmarkedSlugs]);

  const paginated = useMemo(
    () => paginateArticles(filteredArticles, explorerState.page, DEFAULT_PAGE_SIZE),
    [filteredArticles, explorerState.page]
  );

  // Keep URL aligned if filtering or unbookmarking clamped the requested page
  useEffect(() => {
    if (!hydratedRef.current) return;
    if (explorerState.page !== paginated.page) {
      const clampedState = { ...explorerState, page: paginated.page };
      setExplorerState(clampedState);
      commitUrl(clampedState, 'replace');
    }
  }, [explorerState, paginated.page]);

  const goToPage = (targetPage: number) => {
    const bounded = Math.min(Math.max(1, targetPage), Math.max(1, paginated.pageCount));
    if (bounded === paginated.page) return;
    window.clearTimeout(searchTimerRef.current);
    const next: ExplorerState = { ...explorerState, page: bounded };
    setExplorerState(next);
    commitUrl(next, 'push');

    headingRef.current?.focus({ preventScroll: true });
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    sectionRef.current?.scrollIntoView({
      behavior: reduced ? 'auto' : 'smooth',
      block: 'start',
    });
  };

  const clearAllFilters = () => {
    window.clearTimeout(searchTimerRef.current);
    setExplorerState(DEFAULT_EXPLORER_STATE);
    commitUrl(DEFAULT_EXPLORER_STATE, 'push');
  };

  const hasActiveFilters =
    explorerState.category !== 'all' ||
    explorerState.source !== 'all' ||
    explorerState.country !== 'all' ||
    explorerState.query.trim().length > 0 ||
    explorerState.saved;

  const pageWindow = buildPageWindow(paginated.page, paginated.pageCount);

  return (
    <section
      ref={sectionRef}
      data-island="react"
      data-island-label="React 19 Island · client:idle"
      className="scroll-mt-24 rounded-none border border-ink/15 bg-sheet p-4 sm:p-6"
    >
      <div className="flex flex-col gap-4 border-b border-ink/20 pb-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono-code text-xs font-semibold uppercase tracking-widest text-print-accent">
              Browse &amp; Filter Dispatches
            </p>
            <h2
              ref={headingRef}
              tabIndex={-1}
              className="mt-1 font-editorial text-2xl font-semibold text-ink outline-none sm:text-3xl"
            >
              {explorerState.saved ? 'Saved Reading List' : 'Latest Dispatches'} (
              {paginated.total} {paginated.total === 1 ? 'story' : 'stories'})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {explorerState.saved && bookmarks.length > 0 && (
              <button
                type="button"
                onClick={() => persistBookmarks([])}
                className="inline-flex min-h-11 cursor-pointer items-center rounded-none border border-print-accent/40 bg-paper px-3 py-1.5 font-mono-code text-xs font-semibold uppercase tracking-wider text-print-accent transition-colors hover:bg-print-accent hover:text-paper"
              >
                Clear Saved
              </button>
            )}
            <button
              type="button"
              aria-pressed={explorerState.saved}
              onClick={() => updateFilterState({ saved: !explorerState.saved })}
              className={`inline-flex min-h-11 cursor-pointer items-center rounded-none border px-3.5 py-1.5 font-mono-code text-xs font-semibold uppercase tracking-wider transition-colors ${
                explorerState.saved
                  ? 'border-ink bg-ink text-paper'
                  : 'border-ink/25 bg-paper text-ink hover:border-print-accent hover:text-print-accent'
              }`}
            >
              Saved ({bookmarks.length})
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div
            role="tablist"
            aria-label="Filter dispatches by desk"
            className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
          >
            {CATEGORY_TABS.map((tab) => {
              const isSelected = explorerState.category === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => updateFilterState({ category: tab.value })}
                  className={`inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-none border px-3 py-1.5 font-mono-code text-xs font-semibold uppercase tracking-wider transition-colors ${
                    isSelected
                      ? 'border-ink bg-ink text-paper'
                      : 'border-ink/20 bg-paper text-print-muted hover:border-ink hover:text-ink'
                  }`}
                >
                  {tab.label} ({categoryCounts[tab.value] ?? 0})
                </button>
              );
            })}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:flex lg:items-end lg:justify-between">
            <div className="flex flex-col gap-1 lg:w-64">
              <label
                htmlFor={sourceSelectId}
                className="font-mono-code text-[11px] font-semibold uppercase tracking-wider text-print-muted"
              >
                Publication Source
              </label>
              <select
                id={sourceSelectId}
                value={explorerState.source}
                onChange={(e) => updateFilterState({ source: e.target.value })}
                className="min-h-11 w-full rounded-none border border-ink/25 bg-paper px-3.5 py-2 font-mono-code text-xs font-medium text-ink focus-visible:outline-2 focus-visible:outline-print-accent"
              >
                <option value="all">All Sources ({sourceOptions.length})</option>
                {sourceOptions.map((src) => (
                  <option key={src} value={src}>
                    {src}
                  </option>
                ))}
              </select>
            </div>

            {countryOptions.length > 0 && (
              <div className="flex min-w-0 flex-col gap-1 lg:w-48">
                <label htmlFor={countrySelectId} className="font-mono-code text-[11px] font-semibold uppercase tracking-wider text-print-muted">
                  Country / Territory
                </label>
                <select
                  id={countrySelectId}
                  value={explorerState.country}
                  onChange={(e) => updateFilterState({ country: e.target.value })}
                  className="min-h-11 w-full rounded-none border border-ink/25 bg-paper px-3.5 py-2 font-mono-code text-xs font-medium text-ink focus-visible:outline-2 focus-visible:outline-print-accent"
                >
                  <option value="all">Any location</option>
                  {countryOptions.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
                </select>
              </div>
            )}

            <div className="flex min-w-0 flex-1 flex-col gap-1 lg:max-w-sm">
              <label
                htmlFor={queryInputId}
                className="font-mono-code text-[11px] font-semibold uppercase tracking-wider text-print-muted"
              >
                Filter Headlines
              </label>
              <input
                id={queryInputId}
                type="search"
                value={explorerState.query}
                onChange={(e) => handleQueryChange(e.target.value)}
                placeholder="Keyword, topic, or source..."
                className="min-h-11 w-full rounded-none border border-ink/25 bg-paper px-4 py-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-print-accent"
              />
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-none border border-ink/25 bg-paper px-4 py-2 font-mono-code text-xs font-semibold uppercase tracking-wider text-ink transition-colors hover:border-print-accent hover:text-print-accent"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>
      </div>

      {paginated.items.length === 0 ? (
        <div className="py-12 text-center">
          <p className="font-mono-code text-xs uppercase tracking-wider text-print-muted">
            {explorerState.saved && bookmarks.length === 0
              ? 'No saved articles yet. Click “+ SAVE” on any dispatch card to keep it here.'
              : 'No articles match the current filters.'}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="mt-4 inline-flex min-h-11 cursor-pointer items-center rounded-none border border-ink bg-ink px-5 py-2 font-mono-code text-xs font-semibold uppercase tracking-wider text-paper transition-colors hover:border-print-accent hover:bg-print-accent"
            >
              Show All Dispatches
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {paginated.items.map((article) => {
              const isSaved = bookmarkedSlugs.has(article.slug);
              return (
                <article
                  key={article.id}
                  className="group flex min-w-0 flex-col rounded-none border border-ink/15 bg-paper transition-colors hover:border-ink"
                >
                  <div className="flex items-center justify-between border-b border-ink/15 px-4 py-2 font-mono-code text-[11px] uppercase tracking-wider text-print-muted">
                    <span className="font-bold text-print-accent">{article.categoryLabel}</span>
                    <span>{article.publishedLabel}</span>
                  </div>

                  {article.image && <a
                    href={`/article/${article.slug}`}
                    data-fallback-label={article.title}
                    className="news-image-frame block aspect-16/10 overflow-hidden border-b border-ink/15 bg-paper-panel"
                  >
                    <img
                      src={article.image}
                      alt={article.title}
                      width={640}
                      height={400}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      data-news-image=""
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </a>}

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <p className="mb-1.5 truncate font-mono-code text-[11px] uppercase tracking-wider text-print-muted">
                        {article.source} · {article.hasFullContent ? `${article.readingTime} min read` : 'Preview'}
                      </p>
                      <h3 className="font-editorial text-lg font-semibold leading-snug text-ink transition-colors group-hover:text-print-accent">
                        <a href={`/article/${article.slug}`}>{article.title}</a>
                      </h3>
                      <p className={`mt-2 leading-relaxed text-print-muted ${article.image ? 'line-clamp-2 text-xs' : 'line-clamp-8 text-base'}`}>
                        {article.excerpt}
                      </p>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-ink/12 pt-2 font-mono-code text-[11px] uppercase tracking-wider text-print-muted">
                      <a
                        href={`/article/${article.slug}`}
                        className="inline-flex min-h-11 items-center gap-1 pr-2 font-bold text-ink transition-colors hover:text-print-accent"
                      >
                        <span>Read story</span>
                        <span aria-hidden="true">→</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => toggleBookmark(article)}
                        className={`inline-flex min-h-11 cursor-pointer items-center rounded-none border px-3 py-1 font-semibold transition-colors ${
                          isSaved
                            ? 'border-print-accent bg-print-accent text-paper'
                            : 'border-ink/25 bg-sheet text-ink hover:border-ink hover:bg-ink hover:text-paper'
                        }`}
                      >
                        {isSaved ? 'SAVED' : '+ SAVE'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {paginated.pageCount > 1 && (
            <nav
              aria-label="Newsroom pagination"
              className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-ink/15 pt-5 font-mono-code text-xs uppercase tracking-wider"
            >
              <span className="text-print-muted">
                Page <strong className="text-ink">{paginated.page}</strong> of{' '}
                <strong className="text-ink">{paginated.pageCount}</strong>
              </span>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={paginated.page <= 1}
                  onClick={() => goToPage(paginated.page - 1)}
                  className="inline-flex min-h-11 cursor-pointer items-center rounded-none border border-ink/25 bg-paper px-3.5 font-semibold text-ink transition-colors hover:border-ink disabled:cursor-not-allowed disabled:opacity-40"
                >
                  ← Prev
                </button>

                {pageWindow.map((entry, idx) =>
                  entry === 'ellipsis' ? (
                    <span key={`ellipsis-${idx}`} className="px-2 text-print-muted" aria-hidden="true">
                      …
                    </span>
                  ) : (
                    <button
                      key={entry}
                      type="button"
                      aria-current={entry === paginated.page ? 'page' : undefined}
                      onClick={() => goToPage(entry)}
                      className={`inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-none border px-3 font-semibold transition-colors ${
                        entry === paginated.page
                          ? 'border-ink bg-ink text-paper'
                          : 'border-ink/20 bg-paper text-ink hover:border-ink'
                      }`}
                    >
                      {entry}
                    </button>
                  )
                )}

                <button
                  type="button"
                  disabled={paginated.page >= paginated.pageCount}
                  onClick={() => goToPage(paginated.page + 1)}
                  className="inline-flex min-h-11 cursor-pointer items-center rounded-none border border-ink/25 bg-paper px-3.5 font-semibold text-ink transition-colors hover:border-ink disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next →
                </button>
              </div>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
