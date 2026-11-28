import { expect, it } from 'vitest';
import { formatDateVi } from './formatDateVi';

it('formats a timestamp near a day boundary in UTC', () => {
  expect(formatDateVi(new Date('2024-01-01T00:30:00+07:00'))).toBe('Dec 31, 2023');
});
