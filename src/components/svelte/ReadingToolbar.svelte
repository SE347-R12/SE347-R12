<script lang="ts">
  interface Props {
    slug: string;
    title: string;
    source: string;
    lang?: 'vi' | 'en';
  }

  let { slug, title, source, lang = 'en' }: Props = $props();

  const BOOKMARK_KEY = 'astrapress_bookmarks';

  let isSaved = $state(false);
  let canSpeak = $state(false);
  let isSpeaking = $state(false);
  let copied = $state(false);
  let ready = $state(false);

  function syncBookmarkState() {
    try {
      const raw = localStorage.getItem(BOOKMARK_KEY);
      const list = raw ? (JSON.parse(raw) as Array<{ slug: string }>) : [];
      isSaved = Array.isArray(list) && list.some((item) => item?.slug === slug);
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
      const exists = Array.isArray(list) && list.some((item) => item?.slug === slug);
      const next = exists
        ? list.filter((item) => item?.slug && item.slug !== slug)
        : [{ slug, title, source }, ...(Array.isArray(list) ? list.filter((item) => item?.slug) : [])];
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
    syncBookmarkState();
    canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;
    ready = true;

    const updateProgress = () => {
      const target = document.getElementById('article-prose-body');
      if (!target) return;
      const rect = target.getBoundingClientRect();
      const total = Math.max(1, target.offsetHeight - window.innerHeight * 0.45);
      const scrolled = Math.min(total, Math.max(0, -rect.top + window.innerHeight * 0.2));
      const indicator = document.querySelector<HTMLElement>('[data-reading-progress]');
      indicator?.style.setProperty('--reading-progress', String(scrolled / total));
    };

    const handleBeforeSwap = () => {
      stopSpeech();
    };

    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress);
    const prose = document.getElementById('article-prose-body');
    const observer = new ResizeObserver(updateProgress);
    if (prose) observer.observe(prose);
    document.addEventListener('astro:before-swap', handleBeforeSwap);

    return () => {
      window.removeEventListener('scroll', updateProgress);
      window.removeEventListener('resize', updateProgress);
      observer.disconnect();
      document.removeEventListener('astro:before-swap', handleBeforeSwap);
      stopSpeech();
    };
  });
</script>

<div
  role="group"
  aria-label="Article actions"
  data-island="svelte"
  data-island-label="Svelte 5 · Article actions"
  class="flex flex-wrap items-center gap-2 font-mono-code text-xs"
>
  {#if canSpeak}
    <button
      type="button"
      onclick={toggleSpeech}
      class={`inline-flex cursor-pointer min-h-11 items-center gap-1.5 rounded-none border px-3 py-1.5 font-semibold uppercase tracking-wider transition-colors ${
        isSpeaking ? 'border-print-accent bg-print-accent text-paper' : 'border-ink/20 bg-sheet text-ink'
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
    disabled={!ready}
    class="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-none border border-ink/20 bg-sheet px-3 py-1.5 font-semibold uppercase tracking-wider text-ink transition-colors disabled:cursor-wait"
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
    disabled={!ready}
    aria-pressed={isSaved}
    class={`inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-none border px-3 py-1.5 font-semibold uppercase tracking-wider transition-colors disabled:cursor-wait ${
      isSaved ? 'border-print-accent bg-print-accent text-paper' : 'border-ink/20 bg-sheet text-ink'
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
