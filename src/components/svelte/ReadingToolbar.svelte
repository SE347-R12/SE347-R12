<script lang="ts">
  interface Props {
    slug: string;
    title: string;
    source: string;
    lang?: 'vi' | 'en';
  }

  let { slug, title, source, lang = 'en' }: Props = $props();

  const BOOKMARK_KEY = 'astrapress_bookmarks';

  let fontSize = $state(18);
  let theme = $state<'light' | 'sepia' | 'dark'>('light');
  let progress = $state(0);
  let isSaved = $state(false);
  let canSpeak = $state(false);
  let isSpeaking = $state(false);
  let copied = $state(false);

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
    const rawText = `${title}. ${proseEl?.textContent || ''}`.replace(/\s+/g, ' ').trim();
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
    const surface = document.getElementById('article-reading-surface');
    if (surface) {
      surface.setAttribute('data-reading-theme', theme);
      surface.style.setProperty('--article-font-size', `${fontSize}px`);
    }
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
  class="sticky top-16 z-30 rounded-none border border-[#121212]/25 bg-[#F3F0E8]/95 p-3.5 text-[#121212] backdrop-blur"
>
  <div class="flex flex-wrap items-center justify-between gap-3">
    <div class="flex items-center gap-2 font-mono-code text-xs uppercase tracking-wider">
      <span class="border border-[#121212] bg-[#121212] px-2.5 py-1 font-semibold text-[#F3F0E8]">
        Reading · {progress}%
      </span>
    </div>

    <div class="flex flex-wrap items-center gap-2 font-mono-code text-xs">
      <div class="inline-flex items-center rounded-none border border-[#121212]/20 bg-[#FAF8F3]">
        <button
          type="button"
          onclick={() => (fontSize = Math.max(15, fontSize - 1))}
          class="cursor-pointer rounded-none px-2.5 py-1 font-semibold hover:bg-[#121212] hover:text-[#F3F0E8]"
          title="Decrease font size"
        >
          A-
        </button>
        <span class="border-x border-[#121212]/15 px-2 py-1 text-[#52504A]">{fontSize}px</span>
        <button
          type="button"
          onclick={() => (fontSize = Math.min(23, fontSize + 1))}
          class="cursor-pointer rounded-none px-2.5 py-1 font-semibold hover:bg-[#121212] hover:text-[#F3F0E8]"
          title="Increase font size"
        >
          A+
        </button>
      </div>

      <div class="inline-flex items-center rounded-none border border-[#121212]/20 bg-[#FAF8F3]">
        <button
          type="button"
          onclick={() => (theme = 'light')}
          class={`cursor-pointer rounded-none px-2.5 py-1 font-semibold uppercase tracking-wider ${
            theme === 'light' ? 'bg-[#121212] text-[#F3F0E8]' : 'text-[#52504A] hover:text-[#121212]'
          }`}
        >
          Light
        </button>
        <button
          type="button"
          onclick={() => (theme = 'sepia')}
          class={`cursor-pointer rounded-none border-x border-[#121212]/15 px-2.5 py-1 font-semibold uppercase tracking-wider ${
            theme === 'sepia' ? 'bg-[#121212] text-[#F3F0E8]' : 'text-[#52504A] hover:text-[#121212]'
          }`}
        >
          Sepia
        </button>
        <button
          type="button"
          onclick={() => (theme = 'dark')}
          class={`cursor-pointer rounded-none px-2.5 py-1 font-semibold uppercase tracking-wider ${
            theme === 'dark' ? 'bg-[#121212] text-[#F3F0E8]' : 'text-[#52504A] hover:text-[#121212]'
          }`}
        >
          Dark
        </button>
      </div>

      {#if canSpeak}
        <button
          type="button"
          onclick={toggleSpeech}
          class={`inline-flex cursor-pointer items-center gap-1.5 rounded-none border px-3 py-1 font-semibold uppercase tracking-wider transition-colors ${
            isSpeaking
              ? 'border-[#B83B24] bg-[#B83B24] text-[#F3F0E8]'
              : 'border-[#121212]/25 bg-[#FAF8F3] text-[#121212] hover:border-[#121212]'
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
        class="inline-flex cursor-pointer items-center gap-1.5 rounded-none border border-[#121212]/25 bg-[#FAF8F3] px-3 py-1 font-semibold uppercase tracking-wider text-[#121212] transition-colors hover:border-[#B83B24] hover:text-[#B83B24]"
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
        class={`inline-flex cursor-pointer items-center gap-1.5 rounded-none border px-3 py-1 font-semibold uppercase tracking-wider transition-colors ${
          isSaved
            ? 'border-[#B83B24] bg-[#B83B24] text-[#F3F0E8]'
            : 'border-[#121212]/25 bg-[#FAF8F3] text-[#121212] hover:border-[#121212] hover:bg-[#121212] hover:text-[#F3F0E8]'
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
  </div>

  <div class="mt-3 h-[2px] w-full overflow-hidden bg-[#121212]/12">
    <div
      class="h-full bg-[#B83B24] transition-[width] duration-150"
      style={`width: ${progress}%`}
    ></div>
  </div>
</aside>
