import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, expect, it } from 'vitest';
import ReadingToolbar from './ReadingToolbar.svelte';

afterEach(cleanup);

it('increases the reading font size from 18px to 19px', async () => {
  const surface = document.createElement('div');
  surface.id = 'article-reading-surface';
  document.body.appendChild(surface);
  try {
    render(ReadingToolbar, { slug: 'example', title: 'Example', source: 'Example' });
    expect(screen.getByText('18px')).toBeTruthy();
    expect(surface.style.getPropertyValue('--article-font-size')).toBe('18px');
    await fireEvent.click(screen.getByRole('button', { name: 'A+' }));
    expect(screen.getByText('19px')).toBeTruthy();
    expect(surface.style.getPropertyValue('--article-font-size')).toBe('19px');
  } finally {
    surface.remove();
  }
});
