import type { UnifiedArticle } from './news';
import { getVerifiedStoryLocation, type StoryLocation } from './storyLocation';

export interface GlobeStory {
  slug: string;
  title: string;
  excerpt: string;
  source: string;
  publishedAt: string;
  readingTime: number;
  /** Empty when the story has no picture readers can load. */
  cover: string;
  evidence: StoryLocation['evidence'];
}

export interface GlobeLocation {
  id: string;
  location: StoryLocation;
  stories: GlobeStory[];
}

/** Only located reporting can create a marker. A desk or publisher is never a place. */
export function buildGlobeLocations(articles: UnifiedArticle[], covers: Record<string, string> = {}): GlobeLocation[] {
  const groups = new Map<string, GlobeLocation>();
  for (const article of articles) {
    const location = getVerifiedStoryLocation(article);
    if (!location) continue;
    // Editorial landmark coordinates and automatic city coordinates can describe the same city.
    const place = location.label === 'Riddarholmen Church, Stockholm' ? 'Stockholm' : location.label.split(',')[0];
    const id = `${location.countryCode}:${location.precision === 'country' ? 'country' : 'city'}:${place.trim().toLowerCase()}`;
    let group = groups.get(id);
    if (!group) {
      group = { id, location, stories: [] };
      groups.set(id, group);
    }
    if (group.stories.some(story => story.slug === article.slug)) continue;
    group.stories.push({
      slug: article.slug, title: article.title, excerpt: article.excerpt, source: article.source,
      publishedAt: article.publishedAt.toISOString(), readingTime: article.readingTime,
      cover: covers[article.slug] || article.image || '',
      evidence: location.evidence,
    });
  }
  return [...groups.values()];
}
