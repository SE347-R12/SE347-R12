<script lang="ts">
  import { formatSpeechTime, skipChunks, SPEECH_RATES, speechTimeline, splitSpeech, voiceLabel, voicesFor } from '../../lib/speechChunks';

  interface Props {
    slug: string;
    title: string;
    source: string;
    lang?: 'vi' | 'en';
  }

  let { slug, title, source, lang = 'en' }: Props = $props();

  const BOOKMARK_KEY = 'astrapress_bookmarks';
  const SPEECH_KEY = 'astrapress_speech';

  let isSaved = $state(false);
  let canSpeak = $state(false);
  let isSpeaking = $state(false);
  let chunks = $state<string[]>([]);
  let chunkIndex = $state(0);
  let voices = $state.raw<SpeechSynthesisVoice[]>([]);
  let voiceURI = $state('');
  let rate = $state(1);
  const timeline = $derived(speechTimeline(chunks, rate));
  const position = $derived(
    `${formatSpeechTime(timeline[chunkIndex] ?? 0)} / ${formatSpeechTime(timeline[timeline.length - 1])}`
  );
  // cancel() still fires events for the old utterance, so each playback gets its own id.
  let playback = 0;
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

  function pauseSpeech() {
    playback++;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    isSpeaking = false;
  }

  function closePlayer() {
    pauseSpeech();
    chunks = [];
    chunkIndex = 0;
  }

  function speakFrom(index: number) {
    const id = ++playback;
    window.speechSynthesis.cancel();
    chunkIndex = index;
    isSpeaking = true;
    const utterance = new SpeechSynthesisUtterance(chunks[index]);
    utterance.lang = lang === 'vi' ? 'vi-VN' : 'en-US';
    const voice = voices.find((item) => item.voiceURI === voiceURI);
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    }
    utterance.rate = rate;
    utterance.onend = () => {
      if (id !== playback) return;
      if (index + 1 < chunks.length) speakFrom(index + 1);
      else closePlayer();
    };
    utterance.onerror = () => {
      if (id === playback) isSpeaking = false;
    };
    window.speechSynthesis.speak(utterance);
  }

  function toggleSpeech() {
    if (isSpeaking) {
      pauseSpeech();
      return;
    }
    if (!chunks.length) {
      const deck = document.getElementById('article-deck')?.innerText || '';
      // innerText keeps block boundaries, so headings and paragraphs do not run together.
      const prose = document.getElementById('article-prose-body')?.innerText || '';
      chunks = splitSpeech(`${title}\n${deck}\n${prose}`, lang);
    }
    if (chunks.length) speakFrom(chunkIndex);
  }

  /** Move to a sentence; a paused player stays paused until Resume. */
  function seekTo(index: number) {
    if (isSpeaking) speakFrom(index);
    else chunkIndex = index;
  }

  function loadSpeechSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(SPEECH_KEY) || '{}');
      if (typeof saved.voiceURI === 'string') voiceURI = saved.voiceURI;
      if (SPEECH_RATES.includes(saved.rate)) rate = saved.rate;
    } catch {
      // Keep the defaults
    }
  }

  /** Remember the choice and restart the current sentence with it. */
  function applySpeechSettings() {
    try {
      localStorage.setItem(SPEECH_KEY, JSON.stringify({ voiceURI, rate }));
    } catch {
      // Ignore storage errors
    }
    if (isSpeaking) speakFrom(chunkIndex);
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
    // A local copy, so this effect does not depend on the state it sets.
    const supported = 'speechSynthesis' in window;
    canSpeak = supported;
    ready = true;

    // Browsers load the voice list in the background and announce it later.
    const updateVoices = () => {
      voices = voicesFor(window.speechSynthesis.getVoices(), lang);
    };
    if (supported) {
      loadSpeechSettings();
      updateVoices();
      window.speechSynthesis.addEventListener?.('voiceschanged', updateVoices);
    }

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
      closePlayer();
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
      if (supported) window.speechSynthesis.removeEventListener?.('voiceschanged', updateVoices);
      closePlayer();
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
          <rect x="3" y="2" width="4" height="12" />
          <rect x="9" y="2" width="4" height="12" />
        </svg>
        <span>Pause</span>
      {:else}
        <svg class="h-3 w-3" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <polygon points="4,2 14,8 4,14" />
        </svg>
        <span>{chunks.length ? 'Resume' : 'Listen'}</span>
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

  {#if chunks.length}
    <div role="group" aria-label="Audio player" class="flex w-full flex-wrap items-center gap-2">
      <button type="button" aria-label="Back 15 seconds" onclick={() => seekTo(skipChunks(timeline, chunkIndex, -15))}
        class="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center border border-ink/20 bg-sheet px-2 font-semibold text-ink">−15s</button>
      <input
        type="range"
        min="0"
        max={chunks.length - 1}
        value={chunkIndex}
        oninput={(event) => seekTo(event.currentTarget.valueAsNumber)}
        aria-label="Seek in audio"
        aria-valuetext={position}
        class="h-11 min-w-20 flex-1 cursor-pointer accent-print-accent"
      />
      <button type="button" aria-label="Forward 15 seconds" onclick={() => seekTo(skipChunks(timeline, chunkIndex, 15))}
        class="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center border border-ink/20 bg-sheet px-2 font-semibold text-ink">+15s</button>
      <span class="tabular-nums text-ink" title="Estimated time">{position}</span>
      <button type="button" aria-label="Close audio player" onclick={closePlayer}
        class="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center border border-ink/20 bg-sheet px-2 font-semibold text-ink">✕</button>
      <div class="flex w-full flex-wrap items-center gap-x-4 gap-y-2 text-ink">
        {#if voices.length}
          <label class="flex min-w-0 items-center gap-2">
            <span>Voice</span>
            <select
              value={voices.some((voice) => voice.voiceURI === voiceURI) ? voiceURI : ''}
              onchange={(event) => { voiceURI = event.currentTarget.value; applySpeechSettings(); }}
              class="h-11 cursor-pointer border border-ink/20 bg-sheet px-2 font-semibold text-ink min-w-0 max-w-64"
            >
              <option value="">Device default</option>
              {#each voices as voice (voice.voiceURI)}
                <option value={voice.voiceURI}>{voiceLabel(voice)}</option>
              {/each}
            </select>
          </label>
        {/if}
        <label class="flex items-center gap-2">
          <span>Speed</span>
          <select
            value={rate}
            onchange={(event) => { rate = Number(event.currentTarget.value); applySpeechSettings(); }}
            class="h-11 cursor-pointer border border-ink/20 bg-sheet px-2 font-semibold text-ink"
          >
            {#each SPEECH_RATES as option (option)}
              <option value={option}>{option}×</option>
            {/each}
          </select>
        </label>
      </div>
    </div>
  {/if}
</div>
