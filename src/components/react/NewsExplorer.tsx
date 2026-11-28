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
const PAGE_SIZE = 18;

const CATEGORY_TABS = [
  { value: 'all', label: 'Tất cả' },
  { value: 'editorial', label: 'Chuyên đề' },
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
      className="rounded-none border border-[#121212]/15 bg-[#FAF8F3] p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 border-b border-[#121212]/20 pb-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono-code text-xs font-semibold uppercase tracking-widest text-[#B83B24]">
              Tổng hợp theo chuyên mục
            </p>
            <h2 className="mt-1 font-editorial text-2xl font-semibold text-[#121212] sm:text-3xl">
              Tin tức mới nhất ({filteredArticles.length} bài)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-none border border-[#121212]/20 bg-[#F3F0E8] font-mono-code text-xs">
              {(['all', 'vi', 'en'] as const).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setSelectedLang(lang)}
                  className={`cursor-pointer rounded-none px-3 py-1.5 font-semibold uppercase tracking-wider transition-colors ${
                    selectedLang === lang
                      ? 'bg-[#121212] text-[#F3F0E8]'
                      : 'text-[#52504A] hover:text-[#121212]'
                  }`}
                >
                  {lang === 'all' ? 'All' : lang}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowBookmarks((v) => !v)}
              className={`cursor-pointer rounded-none border px-3.5 py-1.5 font-mono-code text-xs font-semibold uppercase tracking-wider transition-colors ${
                showBookmarks
                  ? 'border-[#121212] bg-[#121212] text-[#F3F0E8]'
                  : 'border-[#121212]/25 bg-[#F3F0E8] text-[#121212] hover:border-[#B83B24] hover:text-[#B83B24]'
              }`}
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
                className={`cursor-pointer rounded-none border px-3 py-1.5 font-mono-code text-xs font-semibold uppercase tracking-wider transition-colors ${
                  selectedCategory === tab.value
                    ? 'border-[#121212] bg-[#121212] text-[#F3F0E8]'
                    : 'border-[#121212]/15 bg-[#F3F0E8] text-[#52504A] hover:border-[#121212] hover:text-[#121212]'
                }`}
              >
                {tab.label} ({categoryCounts[tab.value] ?? 0})
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <select
              aria-label="Lọc theo nguồn báo"
              value={selectedSource}
              onChange={(e) => setSelectedSource(e.target.value)}
              className="rounded-none border border-[#121212]/25 bg-[#F3F0E8] px-3.5 py-2 font-mono-code text-xs font-medium text-[#121212] outline-none focus:border-[#B83B24]"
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
              className="w-full rounded-none border border-[#121212]/25 bg-[#F3F0E8] px-4 py-2 text-sm text-[#121212] outline-none focus:border-[#B83B24] sm:w-64"
            />
          </div>
        </div>
      </div>

      {showBookmarks && (
        <div className="mt-4 rounded-none border border-[#121212]/25 bg-[#EAE6DC] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-mono-code text-xs font-bold uppercase tracking-widest text-[#121212]">
              Bài viết đã lưu
            </h3>
            <div className="flex items-center gap-3 font-mono-code text-xs">
              {bookmarks.length > 0 && (
                <button
                  type="button"
                  onClick={() => persistBookmarks([])}
                  className="cursor-pointer uppercase text-[#B83B24] hover:underline"
                >
                  Xóa tất cả
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowBookmarks(false)}
                className="cursor-pointer uppercase text-[#121212] hover:underline"
              >
                Đóng
              </button>
            </div>
          </div>
          {bookmarks.length === 0 ? (
            <p className="mt-2 text-sm text-[#52504A]">
              Chưa có bài báo nào được lưu. Nhấn nút “+ LƯU” ở bất kỳ thẻ bài nào.
            </p>
          ) : (
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {bookmarks.map((b) => (
                <li
                  key={b.slug}
                  className="flex items-center justify-between gap-2 rounded-none border border-[#121212]/15 bg-[#FAF8F3] px-3 py-2 text-sm"
                >
                  <a
                    href={`/article/${b.slug}`}
                    className="truncate font-medium text-[#121212] hover:text-[#B83B24]"
                  >
                    {b.title}
                  </a>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-mono-code text-[11px] text-[#52504A]">{b.source}</span>
                    <button
                      type="button"
                      aria-label={`Bỏ lưu ${b.title}`}
                      onClick={() => removeBookmark(b.slug)}
                      className="cursor-pointer rounded-none px-1.5 py-0.5 font-mono-code text-xs text-[#52504A] hover:bg-[#121212] hover:text-[#F3F0E8]"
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
        <div className="py-12 text-center font-mono-code text-xs uppercase tracking-wider text-[#52504A]">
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
                  className="group flex flex-col rounded-none border border-[#121212]/15 bg-[#F3F0E8] transition-colors hover:border-[#121212]"
                >
                  <div className="flex items-center justify-between border-b border-[#121212]/15 px-4 py-2 font-mono-code text-[11px] uppercase tracking-wider text-[#52504A]">
                    <span className="font-bold text-[#B83B24]">{article.categoryLabel}</span>
                    <span>{article.publishedLabel}</span>
                  </div>

                  <a
                    href={`/article/${article.slug}`}
                    className="block aspect-16/10 overflow-hidden border-b border-[#121212]/15 bg-[#EAE6DC]"
                  >
                    <img
                      src={article.image || '/editorial-covers/fallback-news.svg'}
                      alt={article.title}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </a>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <p className="mb-1.5 truncate font-mono-code text-[11px] uppercase tracking-wider text-[#52504A]">
                        {article.source}
                      </p>
                      <h3 className="font-editorial text-lg font-semibold leading-snug text-[#121212] transition-colors group-hover:text-[#B83B24]">
                        <a href={`/article/${article.slug}`}>{article.title}</a>
                      </h3>
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#52504A]">
                        {article.excerpt}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between border-t border-[#121212]/12 pt-3 font-mono-code text-[11px] uppercase tracking-wider text-[#52504A]">
                      <span>{article.readingTime} phút · {article.sourceLang}</span>
                      <button
                        type="button"
                        onClick={() => toggleBookmark(article)}
                        className={`cursor-pointer rounded-none border px-2.5 py-1 font-semibold transition-colors ${
                          isSaved
                            ? 'border-[#B83B24] bg-[#B83B24] text-[#F3F0E8]'
                            : 'border-[#121212]/25 bg-[#FAF8F3] text-[#121212] hover:border-[#121212] hover:bg-[#121212] hover:text-[#F3F0E8]'
                        }`}
                      >
                        {isSaved ? 'ĐÃ LƯU' : '+ LƯU'}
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
                className="cursor-pointer rounded-none border border-[#121212] bg-[#121212] px-6 py-2.5 font-mono-code text-xs font-semibold uppercase tracking-wider text-[#F3F0E8] transition-colors hover:bg-[#B83B24] hover:border-[#B83B24]"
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
