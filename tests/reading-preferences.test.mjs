import { describe, expect, it } from 'vitest';
import {
  DEFAULT_READING_PREFERENCES,
  loadReadingPreferences,
  parseReadingPreferences,
  saveReadingPreferences,
} from '../src/lib/readingPreferences.ts';

describe('readingPreferences', () => {
  it('preserves both the new device mode and settings from the old article toolbar', () => {
    expect(parseReadingPreferences('{"version":1,"theme":"system","fontSize":22}'))
      .toEqual({ version: 1, theme: 'system', fontSize: 22 });
    expect(parseReadingPreferences('{"version":1,"theme":"sepia","fontSize":17}'))
      .toEqual({ version: 1, theme: 'sepia', fontSize: 17 });
  });

  it('returns defaults for null, empty string, malformed JSON, and wrong version', () => {
    expect(parseReadingPreferences(null)).toEqual(DEFAULT_READING_PREFERENCES);
    expect(parseReadingPreferences('')).toEqual(DEFAULT_READING_PREFERENCES);
    expect(parseReadingPreferences('{bad-json')).toEqual(DEFAULT_READING_PREFERENCES);
    expect(parseReadingPreferences('[]')).toEqual(DEFAULT_READING_PREFERENCES);
    expect(
      parseReadingPreferences(JSON.stringify({ version: 2, theme: 'dark', fontSize: 20 }))
    ).toEqual(DEFAULT_READING_PREFERENCES);
  });

  it('rejects unknown themes and NaN/non-numeric font sizes while clamping valid bounds', () => {
    expect(
      parseReadingPreferences(JSON.stringify({ version: 1, theme: 'neon', fontSize: 21 }))
    ).toEqual({ version: 1, theme: 'light', fontSize: 21 });

    expect(
      parseReadingPreferences(JSON.stringify({ version: 1, theme: 'sepia', fontSize: 'big' }))
    ).toEqual({ version: 1, theme: 'sepia', fontSize: 18 });

    expect(
      parseReadingPreferences(JSON.stringify({ version: 1, theme: 'dark', fontSize: -10 }))
    ).toEqual({ version: 1, theme: 'dark', fontSize: 15 });

    expect(
      parseReadingPreferences(JSON.stringify({ version: 1, theme: 'dark', fontSize: 99 }))
    ).toEqual({ version: 1, theme: 'dark', fontSize: 23 });

    expect(
      parseReadingPreferences(JSON.stringify({ version: 1, theme: 'dark', fontSize: null }))
    ).toEqual({ version: 1, theme: 'dark', fontSize: 18 });
  });

  it('round-trips valid preferences and survives missing/throwing storage', () => {
    const valid = parseReadingPreferences(
      JSON.stringify({ version: 1, theme: 'dark', fontSize: 21 })
    );
    expect(valid).toEqual({ version: 1, theme: 'dark', fontSize: 21 });

    expect(() => saveReadingPreferences(valid)).not.toThrow();
    expect(loadReadingPreferences()).toEqual(DEFAULT_READING_PREFERENCES);
  });
});
