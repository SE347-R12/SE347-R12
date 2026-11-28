import type { APIRoute, GetStaticPaths } from 'astro';
import { getHandbookChapters } from '../../../lib/handbook';

export const prerender = true;

export const getStaticPaths = (async () => {
  const chapters = await getHandbookChapters();
  return chapters.map(({ slug, entry }) => ({
    params: { slug },
    props: { entry, slug },
  }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = ({ props }) => {
  const { entry, slug } = props;
  if (!entry.body?.trim()) {
    throw new Error(`Chương cẩm nang "${slug}" thiếu nội dung Markdown.`);
  }
  return new Response(`# ${entry.data.title}\n\n${entry.body.replace(/\n*$/, '')}\n`, {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
};
