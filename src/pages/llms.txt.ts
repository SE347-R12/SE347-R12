import type { APIRoute } from 'astro';
import { getHandbookChapters, handbookMarkdownPath } from '../lib/handbook';

export const prerender = true;

const singleLine = (text: string) => text.replace(/\s+/g, ' ').trim();
const linkLabel = (text: string) => singleLine(text).replace(/[\\[\]]/g, '\\$&');

export const GET: APIRoute = async ({ site }) => {
  if (!site) throw new Error('Cần cấu hình site trong Astro để tạo URL cho llms.txt.');

  const chapters = await getHandbookChapters();
  const url = (path: string) => new URL(path, site).href;
  const lines = [
    '# AstraPress',
    '',
    '> AstraPress là tạp chí số tương tác và cẩm nang tiếng Việt về kiến trúc, xây dựng và triển khai dự án.',
    '',
    '## Cẩm nang',
    '',
    ...chapters.map(({ slug, entry }) =>
      `- [${linkLabel(entry.data.title)}](${url(handbookMarkdownPath(slug))}): ${singleLine(entry.data.summary)}`,
    ),
    '',
    '## Optional',
    '',
    `- [Kiến trúc AstraPress](${url('/architecture/')}): Tổng quan kiến trúc và cách triển khai.`,
    `- [Newsroom](${url('/news/')}): Trang tin dành cho người đọc.`,
    `- [RSS](${url('/rss.xml')}): Nguồn cấp cập nhật bài viết.`,
    '',
  ];

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
