export const READING_PREFERENCES_KEY = 'astrapress_reading_preferences_v1';
export const MIN_READING_FONT_SIZE = 15;
export const MAX_READING_FONT_SIZE = 23;

export const READING_THEMES = ['light', 'sepia', 'dark', 'system'] as const;
export type ReadingTheme = (typeof READING_THEMES)[number];

export interface ReadingPreferences {
  version: 1;
  theme: ReadingTheme;
  fontSize: number;
}

export const DEFAULT_READING_PREFERENCES: ReadingPreferences = {
  version: 1,
  theme: 'light',
  fontSize: 18,
};

const VALID_THEMES = new Set<ReadingTheme>(READING_THEMES);

export function clampReadingFontSize(size: number): number {
  if (typeof size !== 'number' || !Number.isFinite(size)) {
    return DEFAULT_READING_PREFERENCES.fontSize;
  }
  return Math.min(MAX_READING_FONT_SIZE, Math.max(MIN_READING_FONT_SIZE, Math.round(size)));
}

export function parseReadingPreferences(raw: string | null): ReadingPreferences {
  if (!raw || typeof raw !== 'string') {
    return { ...DEFAULT_READING_PREFERENCES };
  }

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown> | null;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ...DEFAULT_READING_PREFERENCES };
    }
    if (parsed.version !== 1) {
      return { ...DEFAULT_READING_PREFERENCES };
    }

    const theme = VALID_THEMES.has(parsed.theme as ReadingTheme)
      ? (parsed.theme as ReadingTheme)
      : DEFAULT_READING_PREFERENCES.theme;

    const fontSize =
      typeof parsed.fontSize === 'number' && Number.isFinite(parsed.fontSize)
        ? clampReadingFontSize(parsed.fontSize)
        : DEFAULT_READING_PREFERENCES.fontSize;

    return { version: 1, theme, fontSize };
  } catch {
    return { ...DEFAULT_READING_PREFERENCES };
  }
}

export function loadReadingPreferences(): ReadingPreferences {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_READING_PREFERENCES };
    }
    return parseReadingPreferences(window.localStorage.getItem(READING_PREFERENCES_KEY));
  } catch {
    return { ...DEFAULT_READING_PREFERENCES };
  }
}

export function saveReadingPreferences(prefs: ReadingPreferences): void {
  const normalized: ReadingPreferences = {
    version: 1,
    theme: VALID_THEMES.has(prefs.theme) ? prefs.theme : DEFAULT_READING_PREFERENCES.theme,
    fontSize: clampReadingFontSize(prefs.fontSize),
  };

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(READING_PREFERENCES_KEY, JSON.stringify(normalized));
    }
  } catch {
    // Ignore storage quota or blocked storage errors
  }
}
