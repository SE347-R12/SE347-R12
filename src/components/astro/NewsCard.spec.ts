import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { parseHTML } from 'linkedom';
import { expect, it } from 'vitest';
import NewsCard from './NewsCard.astro';
import type { UnifiedArticle } from '../../lib/news';

it('renders the fallback image when the article has no image', async () => {
  const article: UnifiedArticle = {
    id: 'example',
    slug: 'example',
    kind: 'crawled',
    title: 'Example article',
    excerpt: 'Example excerpt',
    category: 'world',
    source: 'Example',
    sourceLang: 'en',
    author: 'Author',
    publishedAt: new Date('2024-01-01T00:00:00Z'),
    image: null,
    originalUrl: null,
    readingTime: 2,
    featured: false,
  };
  const container = await AstroContainer.create();
  const html = await container.renderToString(NewsCard, { props: { article } });
  const { document } = parseHTML(html);
  expect(document.querySelector('img')?.getAttribute('src')).toBe('/editorial-covers/fallback-news.svg');
});
