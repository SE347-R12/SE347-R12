import type { UnifiedArticle } from './news';
import { getVerifiedStoryLocation, type StoryLocation } from './storyLocation';

export interface GlobeStory {
  slug: string;
  title: string;
  excerpt: string;
  source: string;
  publishedAt: string;
  readingTime: number;
  cover: string;
  evidence: StoryLocation['evidence'];
}

export interface GlobeLocation {
  id: string;
  location: StoryLocation;
  stories: GlobeStory[];
}

/** Only curated evidence can create a marker. A desk or publisher is never a place. */
export function buildGlobeLocations(articles: UnifiedArticle[], covers: Record<string, string> = {}): GlobeLocation[] {
  const groups = new Map<string, GlobeLocation>();
  for (const article of articles) {
    const location = getVerifiedStoryLocation(article);
    if (!location) continue;
    const id = `${location.lat.toFixed(4)},${location.lon.toFixed(4)}`;
    let group = groups.get(id);
    if (!group) {
      group = { id, location, stories: [] };
      groups.set(id, group);
    }
    if (group.stories.length >= 3 || group.stories.some(story => story.slug === article.slug)) continue;
    group.stories.push({
      slug: article.slug, title: article.title, excerpt: article.excerpt, source: article.source,
      publishedAt: article.publishedAt.toISOString(), readingTime: article.readingTime,
      cover: covers[article.slug] || article.image || '/editorial-covers/fallback-news.svg',
      evidence: location.evidence,
    });
  }
  return [...groups.values()];
}
