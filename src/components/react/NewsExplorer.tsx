import { useEffect, useMemo, useState } from 'react';

export interface ExplorerArticle {
  id: string;
  slug: string;
  kind: 'editorial' | 'crawled';
  title: string;
  excerpt: string;
  category: string;
  categoryLabel: string;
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
const PAGE_SIZE = 12;

const CATEGORY_TABS = [
  { value: 'all', label: 'Tất cả' },
  { value: 'editorial', label: 'Longform MDX' },
  { value: 'technology', label: 'Công nghệ' },
  { value: 'world', label: 'Thế giới' },
  { value: 'science', label: 'Khoa học' },
  { value: 'vietnam', label: 'Việt Nam' },
  { value: 'culture', label: 'Văn hóa' },
];

export default function NewsExplorer({ articles }: Props) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedLang, setSelectedLang] = useState<'all' | 'vi' | 'en'>('all');
  const [selectedSource, setSelectedSource] = useState<string>('all');
  const [query, setQuery] = useState<string>('');
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const [bookmarks, setBookmarks] = useState<BookmarkEntry[]>([]);
  const [showBookmarks, setShowBookmarks] = useState<boolean>(false);

  const sourceOptions = useMemo(() => {
    return Array.from(new Set(articles.map((a) => a.source))).sort((a, b) =>
      a.localeCompare(b, 'vi')
    );
  }, [articles]);

  useEffect(() => {
    const loadBookmarks = () => {
      try {
        const raw = localStorage.getItem(BOOKMARK_STORAGE_KEY);
        const parsed = raw ? (JSON.parse(raw) as BookmarkEntry[]) : [];
        if (Array.isArray(parsed)) setBookmarks(parsed);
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
    setVisibleCount(PAGE_SIZE);
  }, [selectedCategory, selectedLang, selectedSource, query]);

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

  const removeBookmark = (slug: string) => {
    persistBookmarks(bookmarks.filter((b) => b.slug !== slug));
  };

  const filteredArticles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return articles.filter((item) => {
      if (selectedCategory === 'editorial' && item.kind !== 'editorial') return false;
      if (
        selectedCategory !== 'all' &&
        selectedCategory !== 'editorial' &&
        item.category !== selectedCategory
      ) {
        return false;
      }
      if (selectedLang !== 'all' && item.sourceLang !== selectedLang) return false;
      if (selectedSource !== 'all' && item.source !== selectedSource) return false;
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
  }, [articles, selectedCategory, selectedLang, selectedSource, query]);

  const visibleArticles = filteredArticles.slice(0, visibleCount);
  const remainingCount = Math.max(0, filteredArticles.length - visibleArticles.length);

  return (
    <section
      data-island="react"
      data-island-label="React 19 Island · client:idle"
      className="rounded-2xl border border-zinc-900/10 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-col gap-4 border-b border-zinc-200 pb-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono-code text-xs font-semibold uppercase tracking-wider text-sky-700">
              React 19 Client Island · Lọc đa chiều &amp; Lưu bài đọc sau
            </p>
            <h2 className="mt-1 font-editorial text-2xl font-semibold text-zinc-950">
              Dòng chảy Tin tức ({filteredArticles.length} bài)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full border border-zinc-200 bg-zinc-50 p-0.5 font-mono-code text-xs">
              {(['all', 'vi', 'en'] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setSelectedLang(lang)}
                  className={`cursor-pointer rounded-full px-3 py-1 font-semibold uppercase transition-colors ${
                    selectedLang === lang
                      ? 'bg-zinc-900 text-amber-300'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  {lang === 'all' ? 'All' : lang}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowBookmarks((v) => !v)}
              className="cursor-pointer rounded-full border border-sky-600/30 bg-sky-50 px-3.5 py-1.5 font-mono-code text-xs font-semibold text-sky-800 transition-colors hover:bg-sky-100"
            >
              Đã lưu ({bookmarks.length})
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setSelectedCategory(tab.value)}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  selectedCategory === tab.value
                    ? 'bg-amber-500 text-zinc-950'
                    : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <select
              aria-label="Lọc theo nguồn báo"
              value={selectedSource}
              onChange={(e) => setSelectedSource(e.target.value)}
              className="rounded-full border border-zinc-300 bg-zinc-50 px-3.5 py-2 text-xs font-medium text-zinc-800 outline-none focus:border-amber-500"
            >
              <option value="all">Tất cả nguồn ({sourceOptions.length})</option>
              {sourceOptions.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </select>

            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Lọc nhanh theo tiêu đề, nguồn..."
              className="w-full rounded-full border border-zinc-300 bg-zinc-50 px-4 py-2 text-sm text-zinc-900 outline-none focus:border-amber-500 sm:w-64"
            />
          </div>
        </div>
      </div>

      {showBookmarks && (
        <div className="mt-4 rounded-xl border border-sky-200 bg-sky-50/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-mono-code text-xs font-bold uppercase tracking-wider text-sky-900">
              Danh sách đọc sau (LocalStorage)
            </h3>
            <div className="flex items-center gap-3 font-mono-code text-xs">
              {bookmarks.length > 0 && (
                <button
                  type="button"
                  onClick={() => persistBookmarks([])}
                  className="cursor-pointer text-rose-700 hover:underline"
                >
                  Xóa tất cả
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowBookmarks(false)}
                className="cursor-pointer text-sky-700 hover:underline"
              >
                Đóng
              </button>
            </div>
          </div>
          {bookmarks.length === 0 ? (
            <p className="mt-2 text-sm text-zinc-600">
              Chưa có bài báo nào được lưu. Nhấn nút “+ Lưu” ở bất kỳ thẻ bài nào.
            </p>
          ) : (
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {bookmarks.map((b) => (
                <li
                  key={b.slug}
                  className="flex items-center justify-between gap-2 rounded-lg border border-sky-200 bg-white px-3 py-2 text-sm"
                >
                  <a
                    href={`/article/${b.slug}`}
                    className="truncate font-medium text-zinc-900 hover:text-amber-700"
                  >
                    {b.title}
                  </a>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-mono-code text-[11px] text-zinc-500">{b.source}</span>
                    <button
                      type="button"
                      aria-label={`Bỏ lưu ${b.title}`}
                      onClick={() => removeBookmark(b.slug)}
                      className="cursor-pointer rounded px-1.5 py-0.5 font-mono-code text-xs text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      ×
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {visibleArticles.length === 0 ? (
        <div className="py-12 text-center text-zinc-500">
          Không tìm thấy bài viết khớp bộ lọc hiện tại.
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visibleArticles.map((article) => {
              const isSaved = bookmarkedSlugs.has(article.slug);
              return (
                <article
                  key={article.id}
                  className="group flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50/60 transition-all hover:border-amber-500/50 hover:bg-white hover:shadow-sm"
                >
                  <a
                    href={`/article/${article.slug}`}
                    className="relative block aspect-16/10 overflow-hidden bg-zinc-900"
                  >
                    <img
                      src={article.image || '/editorial-covers/fallback-news.svg'}
                      alt={article.title}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <span className="absolute bottom-2.5 left-2.5 rounded-full bg-zinc-950/85 px-2.5 py-0.5 font-mono-code text-[11px] font-semibold text-amber-300">
                      {article.categoryLabel}
                    </span>
                  </a>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <div className="mb-1.5 flex items-center justify-between font-mono-code text-[11px] text-zinc-500">
                        <span className="truncate font-semibold text-zinc-700">{article.source}</span>
                        <span>{article.publishedLabel}</span>
                      </div>
                      <h3 className="font-editorial text-lg font-semibold leading-snug text-zinc-950 group-hover:text-amber-700">
                        <a href={`/article/${article.slug}`}>{article.title}</a>
                      </h3>
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-zinc-600">
                        {article.excerpt}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-zinc-200/80 pt-3 font-mono-code text-[11px] text-zinc-500">
                      <span>{article.readingTime} phút · {article.sourceLang.toUpperCase()}</span>
                      <button
                        type="button"
                        onClick={() => toggleBookmark(article)}
                        className={`cursor-pointer rounded-full px-2.5 py-1 font-semibold transition-colors ${
                          isSaved
                            ? 'bg-amber-500 text-zinc-950'
                            : 'bg-zinc-200/70 text-zinc-700 hover:bg-zinc-300'
                        }`}
                      >
                        {isSaved ? 'Đã lưu ✓' : '+ Lưu'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {remainingCount > 0 && (
            <div className="mt-8 flex justify-center">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                className="cursor-pointer rounded-full border border-zinc-900/20 bg-zinc-950 px-6 py-2.5 font-mono-code text-xs font-semibold text-amber-300 transition-colors hover:bg-amber-500 hover:text-zinc-950"
              >
                Xem thêm (+{Math.min(PAGE_SIZE, remainingCount)} / còn {remainingCount} bài)
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
