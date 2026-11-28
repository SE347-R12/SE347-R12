import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getAllUnifiedArticles } from '../lib/news';

export async function GET(context: APIContext) {
  const articles = await getAllUnifiedArticles();

  return rss({
    title: 'AstraPress · SE347-R12 Digital Newsroom',
    description:
      'Bản tin công nghệ, khoa học, thế giới và chuyên đề kiến trúc web Astro 7 từ AstraPress.',
    site: context.site || 'https://astrapress-se347.netlify.app',
    items: articles.slice(0, 30).map((article) => ({
      title: article.title,
      pubDate: article.publishedAt,
      description: article.excerpt,
      link: `/article/${article.slug}/`,
    })),
    customData: '<language>vi-vn</language>',
  });
}
