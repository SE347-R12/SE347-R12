import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getAllUnifiedArticles } from '../lib/news';

export async function GET(context: APIContext) {
  const articles = await getAllUnifiedArticles();

  return rss({
    title: 'AstraPress · Interactive Global Digital Edition',
    description:
      'Technology, world affairs, science, Vietnam coverage, and interactive engineering features from AstraPress.',
    site: context.site || 'https://astrapress-se347.netlify.app',
    items: articles.slice(0, 30).map((article) => ({
      title: article.title,
      pubDate: article.publishedAt,
      description: article.excerpt,
      link: `/article/${article.slug}/`,
    })),
    customData: '<language>en-us</language>',
  });
}
