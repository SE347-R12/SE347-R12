<script lang="ts">
  import {
    DEFAULT_READING_PREFERENCES,
    MAX_READING_FONT_SIZE,
    MIN_READING_FONT_SIZE,
    clampReadingFontSize,
    loadReadingPreferences,
    saveReadingPreferences,
    type ReadingTheme,
  } from '../../lib/readingPreferences';

  interface Props {
    slug: string;
    title: string;
    source: string;
    lang?: 'vi' | 'en';
  }

  let { slug, title, source, lang = 'en' }: Props = $props();

  const BOOKMARK_KEY = 'astrapress_bookmarks';

  let fontSize = $state(DEFAULT_READING_PREFERENCES.fontSize);
  let theme = $state<ReadingTheme>(DEFAULT_READING_PREFERENCES.theme);
  let prefsReady = $state(false);
  let progress = $state(0);
  let isSaved = $state(false);
  let canSpeak = $state(false);
  let isSpeaking = $state(false);
  let copied = $state(false);

  function applySurfaceStyles(nextTheme: ReadingTheme, nextSize: number) {
    const surface = document.getElementById('article-reading-surface');
    if (surface) {
      surface.setAttribute('data-reading-theme', nextTheme);
      surface.style.setProperty('--article-font-size', `${nextSize}px`);
    }
  }

  function setTheme(nextTheme: ReadingTheme) {
    theme = nextTheme;
    applySurfaceStyles(theme, fontSize);
    saveReadingPreferences({ version: 1, theme, fontSize });
  }

  function adjustFontSize(delta: number) {
    fontSize = clampReadingFontSize(fontSize + delta);
    applySurfaceStyles(theme, fontSize);
    saveReadingPreferences({ version: 1, theme, fontSize });
  }

  function syncBookmarkState() {
    try {
      const raw = localStorage.getItem(BOOKMARK_KEY);
      const list = raw ? (JSON.parse(raw) as Array<{ slug: string }>) : [];
      isSaved = Array.isArray(list) && list.some((item) => item.slug === slug);
    } catch {
      isSaved = false;
    }
  }

  function toggleBookmark() {
    try {
      const raw = localStorage.getItem(BOOKMARK_KEY);
      const list = raw
        ? (JSON.parse(raw) as Array<{ slug: string; title: string; source: string }>)
        : [];
      const exists = Array.isArray(list) && list.some((item) => item.slug === slug);
      const next = exists
        ? list.filter((item) => item.slug !== slug)
        : [{ slug, title, source }, ...(Array.isArray(list) ? list : [])];
      localStorage.setItem(BOOKMARK_KEY, JSON.stringify(next));
      isSaved = !exists;
      window.dispatchEvent(new CustomEvent('astrapress:bookmarks-changed'));
    } catch {
      // Ignore storage errors
    }
  }

  function stopSpeech() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    isSpeaking = false;
  }

  function toggleSpeech() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (isSpeaking) {
      stopSpeech();
      return;
    }

    const proseEl = document.getElementById('article-prose-body');
    const deck = document.getElementById('article-deck')?.textContent || '';
    const rawText = `${title}. ${deck} ${proseEl?.textContent || ''}`.replace(/\s+/g, ' ').trim();
    if (!rawText) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(rawText.slice(0, 4000));
    utterance.lang = lang === 'vi' ? 'vi-VN' : 'en-US';
    utterance.rate = 1.02;
    utterance.onend = () => {
      isSpeaking = false;
    };
    utterance.onerror = () => {
      isSpeaking = false;
    };
    isSpeaking = true;
    window.speechSynthesis.speak(utterance);
  }

  async function copyShareLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      copied = true;
      window.setTimeout(() => {
        copied = false;
      }, 2000);
    } catch {
      copied = false;
    }
  }

  $effect(() => {
    const loaded = loadReadingPreferences();
    theme = loaded.theme;
    fontSize = loaded.fontSize;
    prefsReady = true;
    applySurfaceStyles(theme, fontSize);
  });

  $effect(() => {
    if (!prefsReady) return;
    applySurfaceStyles(theme, fontSize);
  });

  $effect(() => {
    syncBookmarkState();
    canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;

    const updateProgress = () => {
      const target = document.getElementById('article-prose-body');
      if (!target) return;
      const rect = target.getBoundingClientRect();
      const total = Math.max(1, target.offsetHeight - window.innerHeight * 0.45);
      const scrolled = Math.min(total, Math.max(0, -rect.top + window.innerHeight * 0.2));
      progress = Math.round((scrolled / total) * 100);
    };

    const handleBeforeSwap = () => {
      stopSpeech();
    };

    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    document.addEventListener('astro:before-swap', handleBeforeSwap);

    return () => {
      window.removeEventListener('scroll', updateProgress);
      document.removeEventListener('astro:before-swap', handleBeforeSwap);
      stopSpeech();
    };
  });
</script>

<aside
  data-island="svelte"
  data-island-label="Svelte 5 Island · client:visible"
  class="reading-toolbar rounded-none px-3 pb-2 backdrop-blur"
>
  <details class="group">
    <summary class="flex min-h-11 cursor-pointer list-none items-center gap-2 font-mono-code text-xs font-semibold uppercase tracking-wider focus-visible:outline-2 focus-visible:-outline-offset-2 [&::-webkit-details-marker]:hidden">
      <svg class="h-3 w-3 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" viewBox="0 0 12 12" fill="none" aria-hidden="true">
        <path d="m2.5 4.5 3.5 3.5 3.5-3.5" stroke="currentColor" stroke-width="1.5" />
      </svg>
      Reading tools
      <span class="reading-muted ml-auto whitespace-nowrap tabular-nums">{progress}% read</span>
    </summary>

    <div class="flex flex-wrap items-center gap-2 border-t border-[var(--reading-border)] py-2 font-mono-code text-xs">
      <div class="reading-toolbar-group inline-flex items-center rounded-none">
        <button
          type="button"
          onclick={() => adjustFontSize(-1)}
          disabled={fontSize <= MIN_READING_FONT_SIZE}
          class="reading-toolbar-btn cursor-pointer rounded-none px-2.5 py-1.5 font-semibold disabled:cursor-not-allowed disabled:opacity-45"
          title="Decrease font size"
          aria-label="Decrease font size"
        >
          A-
        </button>
        <span
          class="reading-muted border-x px-2 py-1.5"
          style="border-color: var(--reading-border);"
        >
          {fontSize}px
        </span>
        <button
          type="button"
          onclick={() => adjustFontSize(1)}
          disabled={fontSize >= MAX_READING_FONT_SIZE}
          class="reading-toolbar-btn cursor-pointer rounded-none px-2.5 py-1.5 font-semibold disabled:cursor-not-allowed disabled:opacity-45"
          title="Increase font size"
          aria-label="Increase font size"
        >
          A+
        </button>
      </div>

      <div class="reading-toolbar-group inline-flex items-center rounded-none" role="group" aria-label="Reading theme">
        <button
          type="button"
          data-active={theme === 'light'}
          aria-pressed={theme === 'light'}
          onclick={() => setTheme('light')}
          class="reading-toolbar-btn cursor-pointer rounded-none px-2.5 py-1.5 font-semibold uppercase tracking-wider"
        >
          Light
        </button>
        <button
          type="button"
          data-active={theme === 'sepia'}
          aria-pressed={theme === 'sepia'}
          onclick={() => setTheme('sepia')}
          class="reading-toolbar-btn cursor-pointer rounded-none border-x px-2.5 py-1.5 font-semibold uppercase tracking-wider"
        >
          Sepia
        </button>
        <button
          type="button"
          data-active={theme === 'dark'}
          aria-pressed={theme === 'dark'}
          onclick={() => setTheme('dark')}
          class="reading-toolbar-btn cursor-pointer rounded-none px-2.5 py-1.5 font-semibold uppercase tracking-wider"
        >
          Dark
        </button>
      </div>

      {#if canSpeak}
        <button
          type="button"
          onclick={toggleSpeech}
          class={`inline-flex cursor-pointer items-center gap-1.5 rounded-none border px-3 py-1.5 font-semibold uppercase tracking-wider transition-colors ${
            isSpeaking ? 'border-[#B83B24] bg-[#B83B24] text-[#F3F0E8]' : 'reading-toolbar-btn'
          }`}
        >
          {#if isSpeaking}
            <svg class="h-3 w-3" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              <rect x="3" y="3" width="10" height="10" />
            </svg>
            <span>Stop</span>
          {:else}
            <svg class="h-3 w-3" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              <polygon points="4,2 14,8 4,14" />
            </svg>
            <span>Listen</span>
          {/if}
        </button>
      {/if}

      <button
        type="button"
        onclick={copyShareLink}
        class="reading-toolbar-btn inline-flex cursor-pointer items-center gap-1.5 rounded-none border px-3 py-1.5 font-semibold uppercase tracking-wider transition-colors"
      >
        {#if copied}
          <svg
            class="h-3 w-3"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            aria-hidden="true"
          >
            <polyline points="3,8 6.5,11.5 13,4.5" />
          </svg>
          <span>Copied</span>
        {:else}
          <svg
            class="h-3 w-3"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            aria-hidden="true"
          >
            <rect x="5" y="5" width="8" height="8" />
            <path d="M3 11V3h8" />
          </svg>
          <span>Copy link</span>
        {/if}
      </button>

      <button
        type="button"
        onclick={toggleBookmark}
        class={`inline-flex cursor-pointer items-center gap-1.5 rounded-none border px-3 py-1.5 font-semibold uppercase tracking-wider transition-colors ${
          isSaved ? 'border-[#B83B24] bg-[#B83B24] text-[#F3F0E8]' : 'reading-toolbar-btn'
        }`}
      >
        <svg
          class="h-3 w-3"
          viewBox="0 0 16 16"
          fill={isSaved ? 'currentColor' : 'none'}
          stroke="currentColor"
          stroke-width="1.6"
          aria-hidden="true"
        >
          <path d="M4 2h8v12l-4-3-4 3V2z" />
        </svg>
        <span>{isSaved ? 'Saved' : 'Save'}</span>
      </button>
    </div>
  </details>

  <div class="mt-1 h-[2px] w-full overflow-hidden" style="background-color: var(--reading-border);">
    <div
      class="h-full transition-[width] duration-150"
      style={`width: ${progress}%; background-color: var(--reading-accent);`}
    ></div>
  </div>
</aside>
