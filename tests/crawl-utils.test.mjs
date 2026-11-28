import { describe, expect, it } from 'vitest';
import {
  ArticleSchema,
  estimateReadingTime,
  makeUniqueSlug,
  mergeAndBalanceArticles,
  safeHttpUrl,
  sanitizeHtml,
  toAsciiSlug,
} from '../scripts/crawl-utils.mjs';

describe('crawl-utils', () => {
  it('transliterates Vietnamese diacritics and special characters into clean ASCII slugs', () => {
    expect(toAsciiSlug('Đà Nẵng: Đầu tư công nghệ điện toán đám mây!')).toBe(
      'da-nang-dau-tu-cong-nghe-dien-toan-dam-may'
    );
    expect(toAsciiSlug('   ')).toBe('news-article');
    expect(makeUniqueSlug('Astro 7', 'https://example.com/a')).toMatch(/^astro-7-[0-9a-f]{6}$/);
  });

  it('sanitizes dangerous tags, event attributes, and javascript URIs', () => {
    const dirty =
      '<p onclick="alert(1)">Tin tức</p><script>evil()</script><iframe src="https://x.test"></iframe><a href="javascript:alert(1)">Link</a>';
    const clean = sanitizeHtml(dirty);
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('<iframe');
    expect(clean).not.toContain('onclick');
    expect(clean).not.toContain('javascript:');
    expect(clean).toContain('<p>Tin tức</p>');
  });

  it('estimates reading time accurately with minimum 1 minute', () => {
    expect(estimateReadingTime('<p>Short text</p>')).toBe(1);
    const longBody = `<p>${Array.from({ length: 450 }, () => 'word').join(' ')}</p>`;
    expect(estimateReadingTime(longBody)).toBe(2);
  });

  it('validates HTTP/HTTPS URLs safely', () => {
    expect(safeHttpUrl('https://vnexpress.net/tin-tuc')).toBe('https://vnexpress.net/tin-tuc');
    expect(safeHttpUrl('ftp://files.example.com/a.txt')).toBeNull();
    expect(safeHttpUrl('not-a-url')).toBeNull();
  });

  it('validates articles with Zod v4 ArticleSchema', () => {
    const valid = {
      id: 'sample-123456',
      slug: 'sample-123456',
      title: 'Astro 7 Released',
      excerpt: 'Summary',
      bodyHtml: '<p>Full content</p>',
      category: 'technology',
      source: 'DEV Community',
      sourceLang: 'en',
      author: 'Editorial',
      publishedAt: '2026-11-28T08:00:00.000Z',
      image: null,
      originalUrl: 'https://dev.to/example',
      readingTime: 3,
      featured: false,
    };
    expect(ArticleSchema.safeParse(valid).success).toBe(true);
    expect(ArticleSchema.safeParse({ ...valid, title: 'ab' }).success).toBe(false);
  });

  it('preserves previous Vietnamese articles when regional feeds skip and balances cap', () => {
    const prevVi = {
      id: 'vn-1',
      slug: 'vn-1',
      title: 'Tin Việt Nam cũ hơn',
      excerpt: 'Tóm tắt VN',
      bodyHtml: '<p>Nội dung VN</p>',
      category: 'vietnam',
      source: 'VnExpress',
      sourceLang: 'vi',
      author: 'VnExpress',
      publishedAt: '2026-11-27T08:00:00.000Z',
      image: 'https://example.com/vn.jpg',
      originalUrl: 'https://vnexpress.net/1',
      readingTime: 2,
      featured: false,
    };

    const freshEn = Array.from({ length: 10 }, (_, idx) => ({
      id: `bbc-${idx}`,
      slug: `bbc-${idx}`,
      title: `Global Tech Story ${idx}`,
      excerpt: 'Summary',
      bodyHtml: '<p>Body</p>',
      category: 'technology',
      source: 'BBC News',
      sourceLang: 'en',
      author: 'BBC',
      publishedAt: `2026-11-28T0${idx % 9}:00:00.000Z`,
      image: idx < 2 ? `https://example.com/${idx}.jpg` : null,
      originalUrl: `https://bbc.co.uk/${idx}`,
      readingTime: 2,
      featured: false,
    }));

    const result = mergeAndBalanceArticles(freshEn, [prevVi], 8, 4);
    expect(result).toHaveLength(8);
    expect(result.some((a) => a.id === 'vn-1')).toBe(true);
    expect(result.filter((a) => a.featured).length).toBeLessThanOrEqual(4);
  });
});
