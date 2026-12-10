import type { UnifiedArticle } from './news';

/** Articles arrive in publication order. Give each feature a different desk where possible. */
export function selectFrontPage(articles: UnifiedArticle[], heroSlugs: Set<string>) {
  const used = new Set(heroSlugs);
  const desks = new Set<string>();
  const features: UnifiedArticle[] = [];
  const briefs: UnifiedArticle[] = [];
  const withPhoto = articles.filter(article => article.image && article.hasFullContent);
  for (const pool of [withPhoto, articles]) {
    for (const story of pool) {
      if (features.length === 3) break;
      if (used.has(story.slug) || desks.has(story.category)) continue;
      features.push(story);
      desks.add(story.category);
      used.add(story.slug);
    }
  }
  for (const story of articles) {
    if (briefs.length === 4) break;
    if (used.has(story.slug)) continue;
    (features.length < 3 ? features : briefs).push(story);
    used.add(story.slug);
  }
  return { features, briefs };
}
