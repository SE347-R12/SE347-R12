import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import NewsExplorer, { type ExplorerArticle } from './NewsExplorer';

afterEach(cleanup);

it('shows only articles in the selected category', () => {
  const article: ExplorerArticle = {
    id: 'tech',
    slug: 'tech',
    kind: 'crawled',
    title: 'Technology story',
    excerpt: 'An excerpt',
    category: 'technology',
    categoryLabel: 'Technology',
    source: 'Example',
    sourceLang: 'en',
    author: 'Author',
    publishedLabel: 'Jan 01, 2024',
    image: null,
    readingTime: 2,
  };
  render(<NewsExplorer articles={[article, { ...article, id: 'world', slug: 'world', title: 'World story', category: 'world', categoryLabel: 'World' }]} />);
  expect(screen.getByRole('heading', { name: 'World story' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Technology (1)' }));
  expect(screen.getByRole('heading', { name: 'Technology story' })).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'World story' })).toBeNull();
});
