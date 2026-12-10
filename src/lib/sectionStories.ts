import type { UnifiedArticle } from './news';

export function selectSectionStories(articles: UnifiedArticle[], covers: Record<string, string>) {
  const cover = (article: UnifiedArticle) => covers[article.slug] || article.image;
  const lead = articles.find(article => article.hasFullContent && covers[article.slug])
    ?? articles.find(article => article.hasFullContent && article.image)
    ?? articles.find(cover)
    ?? articles[0];
  const remaining = articles.filter(article => article !== lead);

  // Pick a real photo from this page and leave all other stories in archive order.
  const photoBrief = articles.length >= 6 ? remaining.find(cover) : undefined;
  const briefCount = articles.length <= 2 ? 0 : photoBrief ? 4 : 5;
  const textStories = remaining.filter(article => article !== photoBrief);

  return {
    lead,
    photoBrief,
    briefs: textStories.slice(0, briefCount),
    archive: textStories.slice(briefCount),
  };
}
