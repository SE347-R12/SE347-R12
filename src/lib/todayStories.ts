import type { UnifiedArticle } from './news';

const DAY_MS = 86_400_000;
const COMMON_WORDS = new Set('about after again amid been before first from have into more most near over says than that their they this what when where which will with year years your january december 2026 2027'.split(' '));

const headlineWords = (title: string) =>
  new Set((title.toLowerCase().match(/[\p{L}\d]{4,}/gu) ?? []).filter(word => !COMMON_WORDS.has(word)));
/** BBC News and BBC Asia are one newsroom, so they count once. */
const newsroom = (story: UnifiedArticle) => story.source.split(' ')[0];

/**
 * There are no view counts, so "hot" means covered by the most other newsrooms:
 * two headlines are about the same event when they share at least two distinctive words.
 * Ties go to the earlier story in the list.
 */
export function findHotStory(stories: UnifiedArticle[]): UnifiedArticle | undefined {
  const words = stories.map(story => headlineWords(story.title));
  let best: { story: UnifiedArticle; score: number } | undefined;
  for (const [index, story] of stories.entries()) {
    if (!story.image || !story.hasFullContent) continue;
    const others = new Set<string>();
    stories.forEach((other, otherIndex) => {
      if (newsroom(other) === newsroom(story)) return;
      if ([...words[index]].filter(word => words[otherIndex].has(word)).length >= 2) others.add(newsroom(other));
    });
    if (others.size > 0 && others.size > (best?.score ?? 0)) best = { story, score: others.size };
  }
  return best?.story;
}

/** Stories from the last 24 hours: the hot story first, then newest first, taking turns between desks so no single feed fills the front. */
export function selectTodayStories(articles: UnifiedArticle[], now: number): UnifiedArticle[] {
  const recent = articles
    .filter(article => {
      const age = now - article.publishedAt.getTime();
      return age >= 0 && age <= DAY_MS;
    })
    .sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());
  const hot = findHotStory(recent);
  const desks = new Map<string, UnifiedArticle[]>();
  for (const article of recent) {
    if (article !== hot) desks.set(article.category, [...(desks.get(article.category) ?? []), article]);
  }
  const queues = [...desks.values()];
  const mixed = hot ? [hot] : [];
  for (let turn = 0; queues.some(queue => turn < queue.length); turn++) {
    for (const queue of queues) if (queue[turn]) mixed.push(queue[turn]);
  }
  return mixed;
}
