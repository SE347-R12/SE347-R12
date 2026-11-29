import { getCollection } from 'astro:content';

export async function getHandbookChapters() {
  const entries = await getCollection('handbook');
  return entries
    .map((entry) => ({ slug: entry.id.replace(/\.md$/i, ''), entry }))
    .sort((a, b) => a.entry.data.order - b.entry.data.order);
}

export function handbookMarkdownPath(slug: string) {
  return `/docs/${slug}/index.md`;
}
