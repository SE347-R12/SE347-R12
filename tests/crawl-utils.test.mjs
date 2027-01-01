import { describe, expect, it } from 'vitest';
import {
  ArticleSchema,
  estimateReadingTime,
  extractReadableArticle,
  makeUniqueSlug,
  mergeAndBalanceArticles,
  pickLargestSrcsetUrl,
  safeHttpUrl,
  sanitizeHtml,
  stripHtml,
  toAsciiSlug,
  upgradeImageUrl,
} from '../scripts/crawl-utils.mjs';

describe('crawl-utils', () => {
  it('transliterates Vietnamese diacritics and special characters into clean ASCII slugs', () => {
    expect(toAsciiSlug('Đà Nẵng: Đầu tư công nghệ điện toán đám mây!')).toBe(
      'da-nang-dau-tu-cong-nghe-dien-toan-dam-may'
    );
    expect(toAsciiSlug('   ')).toBe('news-article');
    expect(makeUniqueSlug('Astro 7', 'https://example.com/a')).toMatch(/^astro-7-[0-9a-f]{6}$/);
    expect(toAsciiSlug(stripHtml('iPhone 18 v&agrave; 18e c&oacute; th&#x1EC3;'))).toBe(
      'iphone-18-va-18e-co-the'
    );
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

  it('keeps YouTube and Vimeo players but no other frame', () => {
    const short = sanitizeHtml('<p>Clip</p><iframe onload="x()" src="https://www.youtube.com/embed/DGcKxmzCi4o?autoplay=1" width="315" height="560"></iframe>');
    expect(short).toContain('src="https://www.youtube-nocookie.com/embed/DGcKxmzCi4o"');
    expect(short).toContain('height="560"');
    expect(short).not.toMatch(/onload|autoplay/);
    expect(sanitizeHtml(short)).toBe(short);
    expect(sanitizeHtml('<iframe src="https://player.vimeo.com/video/76979871"></iframe>')).toContain('player.vimeo.com/video/76979871');
    for (const src of ['https://youtube.com.evil.test/embed/DGcKxmzCi4o', 'https://www.youtube.com/redirect?q=x', 'javascript:alert(1)', 'https://ads.test/']) {
      expect(sanitizeHtml(`<iframe src="${src}"></iframe>`)).toBe('');
    }
  });

  it('keeps BBC pictures in place with a plain caption', () => {
    const text = n => `<div data-x><p>Paragraph ${n}. ${'The ranch lies south of Santa Fe, and officials want answers. '.repeat(5)}</p></div>`;
    const figure = (id, caption) => `<div class="wrap"><figure><div><span><picture><source srcset="x.webp"><img alt="${id}" src="https://ichef.bbci.co.uk/ace/standard/1024/cpsprodpb/${id}.jpg" width="1024" height="576"></picture></span><span role="text"><span>Image source, </span>Reuters</span></div>${caption}</figure></div>`;
    const page = `<html><body><article><h1>Story</h1>${figure('cover', '')}${text(1)}${figure('map', '<figcaption><span>Image caption, </span><div><p>The ranch in 2019</p></div></figcaption>')}${text(2)}${figure('Your Voice banner image', '')}${text(3)}</article></body></html>`;
    const { bodyHtml } = extractReadableArticle(page, 'https://www.bbc.co.uk/news/articles/x');
    expect(bodyHtml.match(/<img/g)).toHaveLength(2);
    expect(bodyHtml).toContain('<figcaption>The ranch in 2019 (Reuters)</figcaption>');
    const order = ['cover.jpg', 'Paragraph 1', 'map.jpg', 'Paragraph 2', 'Paragraph 3'].map(item => bodyHtml.indexOf(item));
    expect(order.every((at, i) => at >= 0 && (i === 0 || at > order[i - 1]))).toBe(true);
  });

  it('keeps a lazy-loaded video when extracting a full page', () => {
    const paragraph = `<p>${'The station is busy before the holidays, and every bus is full. '.repeat(6)}</p>`;
    const page = `<html><body><article><h1>Story</h1>${paragraph}${paragraph}<div><iframe data-src="https://www.youtube.com/embed/DGcKxmzCi4o"></iframe></div><iframe src="https://ads.test/"></iframe>${paragraph}</article></body></html>`;
    const { bodyHtml } = extractReadableArticle(page, 'https://news.test/story');
    expect(bodyHtml.match(/<iframe/g)).toHaveLength(1);
    expect(bodyHtml).toContain('youtube-nocookie.com/embed/DGcKxmzCi4o');
  });

  it('extracts full readable article HTML, promotes lazy data-src images, and strips noisy blocks', () => {
    const sampleHtml = `
      <!doctype html>
      <html>
        <head><title>Tin thử nghiệm</title></head>
        <body>
          <article>
            <h1>Phát triển công nghệ web thế hệ mới tại Việt Nam</h1>
            <p>Đoạn mở đầu rất chi tiết phân tích xu hướng kiến trúc web tĩnh kết hợp trải nghiệm tương tác 3D trên trình duyệt hiện đại.</p>
            <figure>
              <img src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" data-src="/images/hero-photo.jpg" alt="Minh họa" />
            </figure>
            <p>Đoạn thứ hai trình bày số liệu thực tế về hiệu năng tải trang, thời gian phản hồi trên thiết bị di động và khả năng tối ưu băng thông cho tòa soạn số.</p>
            <p>Đoạn thứ ba tổng hợp nhận định của các kỹ sư phần mềm về tự động hóa thu thập dữ liệu và kiểm thử định kỳ qua quy trình CI/CD hiện đại.</p>
            <div class="box-tinlienquan"><p>Tin liên quan không nên xuất hiện trong nội dung chính</p></div>
            <script>alert("xss")</script>
          </article>
        </body>
      </html>
    `;

    const extracted = extractReadableArticle(sampleHtml, 'https://vnexpress.net/bai-viet-1.html');
    expect(extracted).not.toBeNull();
    expect(extracted.textLength).toBeGreaterThan(260);
    expect(extracted.bodyHtml).toContain('https://vnexpress.net/images/hero-photo.jpg');
    expect(extracted.bodyHtml).not.toContain('box-tinlienquan');
    expect(extracted.bodyHtml).not.toContain('<script');
    expect(extracted.leadImage).toBe('https://vnexpress.net/images/hero-photo.jpg');
  });

  it('rejects short/empty HTML when extracting readable article', () => {
    expect(extractReadableArticle('<p>Quá ngắn</p>', 'https://example.com')).toBeNull();
  });

  it('estimates reading time accurately with minimum 1 minute', () => {
    expect(estimateReadingTime('<p>Short text</p>')).toBe(1);
    const longBody = `<p>${Array.from({ length: 450 }, () => 'word').join(' ')}</p>`;
    expect(estimateReadingTime(longBody)).toBe(2);
  });

  it('validates HTTP/HTTPS URLs safely', () => {
    expect(safeHttpUrl('https://vnexpress.net/tin-tuc')).toBe('https://vnexpress.net/tin-tuc');
    expect(safeHttpUrl('/anh.jpg', 'https://tuoitre.vn/tin.htm')).toBe('https://tuoitre.vn/anh.jpg');
    expect(safeHttpUrl('ftp://files.example.com/a.txt')).toBeNull();
    expect(safeHttpUrl('data:image/png;base64,abc')).toBeNull();
  });

  it('validates articles with Zod v4 ArticleSchema', () => {
    const valid = {
      id: 'sample-123456',
      slug: 'sample-123456',
      title: 'Astro 7 Released',
      excerpt: 'Summary',
      bodyHtml: '<p>Full content</p>',
      hasFullContent: true,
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
      bodyHtml: '<p>Nội dung VN đầy đủ</p>',
      hasFullContent: true,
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
      hasFullContent: false,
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

  it('keeps stories that left a healthy feed for the retention window, then lets them expire', () => {
    const story = (slug, ageInDays, location) => ({
      id: slug, slug, title: `Dispatch ${slug}`, excerpt: 'Reporting excerpt',
      bodyHtml: '<p>Reporting excerpt</p>', hasFullContent: true, category: 'world',
      source: 'Example News', sourceLang: 'en', author: 'Staff',
      publishedAt: new Date(Date.now() - ageInDays * 86_400_000).toISOString(),
      image: null, originalUrl: `https://example.com/${slug}`, readingTime: 2, featured: false, location,
    });
    const location = {
      label: 'Tokyo, Japan', countryCode: 'JP', lat: 35.68, lon: 139.76, precision: 'city',
      evidence: { text: 'Reporting from Tokyo', sourceUrl: 'https://example.com/tokyo' },
    };
    const actual = mergeAndBalanceArticles([story('fresh', 0)], [
      story('located', 2, location), story('expired', 15, location), story('no-place', 13), story('fresh', 3),
    ], 5);
    expect(actual.map(item => item.slug)).toEqual(['fresh', 'located', 'no-place']);
  });

  it('upgrades low-res BBC, Tuoi Tre, and DEV.to image URLs while preserving signed CDN URLs', () => {
    expect(
      upgradeImageUrl('https://ichef.bbci.co.uk/ace/standard/240/cpsprodpb/1ac8/live/hero.jpg')
    ).toBe('https://ichef.bbci.co.uk/ace/standard/1024/cpsprodpb/1ac8/live/hero.jpg');

    expect(
      upgradeImageUrl('https://cdn2.tuoitre.vn/thumb_w/730/47158475/2026/11/28/photo.jpg')
    ).toBe('https://cdn2.tuoitre.vn/thumb_w/1200/47158475/2026/11/28/photo.jpg');

    expect(
      upgradeImageUrl('https://media2.dev.to/dynamic/image/width=640,height=320,fit=cover/https%3A%2F%2Fexample.com%2Fa.jpg')
    ).toBe('https://media2.dev.to/dynamic/image/width=1200,height=320,fit=cover/https%3A%2F%2Fexample.com%2Fa.jpg');

    const signedVn =
      'https://i1-vnexpress.vnecdn.net/2026/11/28/a.jpg?w=680&h=0&q=100&dpr=1&fit=crop&s=3UcyfA5oYENlsTmdrkaWbQ';
    expect(upgradeImageUrl(signedVn)).toBe(signedVn);

    const signedDanTri =
      'https://cdnphoto.dantri.com.vn/Ymz7DY8nP_v_orPQFGucz2Ln9DI=/2026/11/28/a2.jpg';
    expect(upgradeImageUrl(signedDanTri)).toBe(signedDanTri);
  });

  it('picks the largest candidate from srcset attributes', () => {
    expect(
      pickLargestSrcsetUrl('https://img.test/a-320.jpg 320w, https://img.test/a-1280.jpg 1280w, https://img.test/a-640.jpg 640w')
    ).toBe('https://img.test/a-1280.jpg');
  });

  it('extracts ogImage, upgrades Tuoi Tre in-body thumbs, and strips tiny zoom/promo images', () => {
    const html = `
      <!doctype html>
      <html>
        <head>
          <meta property="og:image" content="https://ichef.bbci.co.uk/ace/standard/240/cpsprodpb/lead.jpg" />
        </head>
        <body>
          <article>
            <h1>Bản tin tổng hợp chất lượng ảnh HD trên nền tảng web hiện đại</h1>
            <img src="https://cdn2.tuoitre.vn/zoom/100_100/avatar.jpg" alt="tiny zoom" />
            <img src="https://static-tuoitre.tuoitre.vn/tuoitre/web_images/banner_gg_news_v2.png" alt="promo" />
            <figure>
              <img src="https://cdn2.tuoitre.vn/thumb_w/730/47158475/2026/11/28/photo.jpg" alt="main" />
            </figure>
            <p>Đoạn văn phân tích chi tiết kiến trúc nâng cấp ảnh tự động khi thu thập dữ liệu báo chí từ các nguồn tin cậy trên internet nhằm bảo đảm hiển thị sắc nét.</p>
            <p>Nội dung bổ sung kiểm tra ngưỡng độ dài văn bản tối thiểu để trình phân tích Readability trích xuất đầy đủ thân bài viết mà không giữ lại ảnh quảng cáo hay biểu tượng nhỏ.</p>
          </article>
        </body>
      </html>
    `;
    const extracted = extractReadableArticle(html, 'https://tuoitre.vn/tin-test.htm');
    expect(extracted).not.toBeNull();
    expect(extracted.ogImage).toBe('https://ichef.bbci.co.uk/ace/standard/1024/cpsprodpb/lead.jpg');
    expect(extracted.bodyHtml).not.toContain('zoom/100_100');
    expect(extracted.bodyHtml).not.toContain('banner_gg_news');
    expect(extracted.bodyHtml).toContain('thumb_w/1200');
  });

  it('balances all 5 categories equitably so science and culture are never starved', () => {
    const categories = ['technology', 'world', 'science', 'vietnam', 'culture'];
    const skewed = [];
    for (let i = 0; i < 30; i++) {
      skewed.push({
        id: `tech-${i}`,
        slug: `tech-${i}`,
        title: `Heavy Tech Story ${i}`,
        excerpt: 'Summary',
        bodyHtml: '<p>Full body</p>',
        hasFullContent: true,
        category: 'technology',
        source: 'DEV',
        sourceLang: 'en',
        author: 'A',
        publishedAt: `2026-11-28T0${i % 9}:10:00.000Z`,
        image: null,
        originalUrl: `https://example.com/tech/${i}`,
        readingTime: 2,
        featured: false,
      });
    }
    for (const cat of categories) {
      if (cat === 'technology') continue;
      for (let i = 0; i < 4; i++) {
        skewed.push({
          id: `${cat}-${i}`,
          slug: `${cat}-${i}`,
          title: `Story for ${cat} ${i}`,
          excerpt: 'Summary',
          bodyHtml: '<p>Full body</p>',
          hasFullContent: true,
          category: cat,
          source: 'Source',
          sourceLang: cat === 'vietnam' ? 'vi' : 'en',
          author: 'A',
          publishedAt: `2026-11-28T0${i}:00:00.000Z`,
          image: null,
          originalUrl: `https://example.com/${cat}/${i}`,
          readingTime: 2,
          featured: false,
        });
      }
    }

    const balanced = mergeAndBalanceArticles(skewed, [], 15, 6);
    expect(balanced).toHaveLength(15);
    expect(balanced.filter((a) => a.category === 'science')).toHaveLength(3);
    expect(balanced.filter((a) => a.category === 'culture')).toHaveLength(3);
    expect(balanced.filter((a) => a.category === 'world')).toHaveLength(3);
    expect(balanced.filter((a) => a.category === 'vietnam')).toHaveLength(3);
  });
});
