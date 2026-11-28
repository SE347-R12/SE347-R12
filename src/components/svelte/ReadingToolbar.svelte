<script lang="ts">
  interface Props {
    slug: string;
    title: string;
    source: string;
  }

  let { slug, title, source }: Props = $props();

  const BOOKMARK_KEY = 'astrapress_bookmarks';

  let fontSize = $state(18);
  let theme = $state<'light' | 'sepia' | 'dark'>('light');
  let progress = $state(0);
  let isSaved = $state(false);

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

  $effect(() => {
    const surface = document.getElementById('article-reading-surface');
    if (surface) {
      surface.setAttribute('data-reading-theme', theme);
      surface.style.setProperty('--article-font-size', `${fontSize}px`);
    }
  });

  $effect(() => {
    syncBookmarkState();

    const updateProgress = () => {
      const target = document.getElementById('article-prose-body');
      if (!target) return;
      const rect = target.getBoundingClientRect();
      const total = Math.max(1, target.offsetHeight - window.innerHeight * 0.45);
      const scrolled = Math.min(total, Math.max(0, -rect.top + window.innerHeight * 0.2));
      progress = Math.round((scrolled / total) * 100);
    };

    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateProgress);
    };
  });
</script>

<aside
  data-island="svelte"
  data-island-label="Svelte 5 Island · client:visible"
  class="sticky top-20 rounded-2xl border border-zinc-900/10 bg-white/90 p-4 text-zinc-900 shadow-sm backdrop-blur"
>
  <div class="flex flex-wrap items-center justify-between gap-3">
    <div class="flex items-center gap-2 font-mono-code text-xs">
      <span class="rounded-full bg-orange-500/15 px-2.5 py-1 font-bold text-orange-700">
        Svelte 5 Reader
      </span>
      <span class="text-zinc-500">Tiến độ: <strong class="text-zinc-900">{progress}%</strong></span>
    </div>

    <div class="flex flex-wrap items-center gap-2 font-mono-code text-xs">
      <div class="inline-flex items-center rounded-full border border-zinc-200 bg-zinc-50 p-0.5">
        <button
          type="button"
          onclick={() => (fontSize = Math.max(15, fontSize - 1))}
          class="cursor-pointer rounded-full px-2.5 py-1 font-semibold hover:bg-zinc-200"
          title="Giảm cỡ chữ"
        >
          A-
        </button>
        <span class="px-1.5 text-zinc-500">{fontSize}px</span>
        <button
          type="button"
          onclick={() => (fontSize = Math.min(23, fontSize + 1))}
          class="cursor-pointer rounded-full px-2.5 py-1 font-semibold hover:bg-zinc-200"
          title="Tăng cỡ chữ"
        >
          A+
        </button>
      </div>

      <div class="inline-flex items-center rounded-full border border-zinc-200 bg-zinc-50 p-0.5">
        <button
          type="button"
          onclick={() => (theme = 'light')}
          class={`cursor-pointer rounded-full px-2.5 py-1 font-semibold ${
            theme === 'light' ? 'bg-zinc-900 text-white' : 'text-zinc-600'
          }`}
        >
          Sáng
        </button>
        <button
          type="button"
          onclick={() => (theme = 'sepia')}
          class={`cursor-pointer rounded-full px-2.5 py-1 font-semibold ${
            theme === 'sepia' ? 'bg-amber-800 text-amber-50' : 'text-zinc-600'
          }`}
        >
          Giấy
        </button>
        <button
          type="button"
          onclick={() => (theme = 'dark')}
          class={`cursor-pointer rounded-full px-2.5 py-1 font-semibold ${
            theme === 'dark' ? 'bg-zinc-950 text-amber-300' : 'text-zinc-600'
          }`}
        >
          Tối
        </button>
      </div>

      <button
        type="button"
        onclick={toggleBookmark}
        class={`cursor-pointer rounded-full px-3 py-1.5 font-semibold transition-colors ${
          isSaved
            ? 'bg-amber-500 text-zinc-950'
            : 'border border-zinc-300 bg-white text-zinc-800 hover:border-amber-500'
        }`}
      >
        {isSaved ? 'Đã lưu ✓' : '+ Lưu bài'}
      </button>
    </div>
  </div>

  <div class="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200">
    <div
      class="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-500 transition-[width] duration-150"
      style={`width: ${progress}%`}
    ></div>
  </div>
</aside>
