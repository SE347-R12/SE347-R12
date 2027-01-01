/** Rough English narration speed, used only to estimate positions on the seek bar. */
const CHARACTERS_PER_SECOND = 15;
const MAX_CHUNK = 240;

/**
 * Browsers cannot seek inside an utterance, so narration is a playlist of sentences.
 * Short utterances also avoid Chrome cutting off long ones part-way through.
 */
export function splitSpeech(text: string, lang = 'en'): string[] {
  const segmenter = new Intl.Segmenter(lang, { granularity: 'sentence' });
  const chunks: string[] = [];
  for (const line of text.split(/\n+/)) {
    for (const { segment } of segmenter.segment(line.replace(/\s+/g, ' ').trim())) {
      let rest = segment.trim();
      while (rest.length > MAX_CHUNK) {
        const space = rest.lastIndexOf(' ', MAX_CHUNK);
        const cut = space > 0 ? space : MAX_CHUNK;
        chunks.push(rest.slice(0, cut));
        rest = rest.slice(cut).trim();
      }
      if (/[\p{L}\p{N}]/u.test(rest)) chunks.push(rest);
    }
  }
  return chunks;
}

/** Estimated start time of every chunk in seconds, followed by the total duration. */
export function speechTimeline(chunks: string[], rate = 1): number[] {
  const starts = [0];
  for (const chunk of chunks) starts.push(starts[starts.length - 1] + chunk.length / (CHARACTERS_PER_SECOND * rate));
  return starts;
}

/** Jump by seconds, always moving at least one sentence and staying inside the story. */
export function skipChunks(timeline: number[], index: number, seconds: number): number {
  const last = timeline.length - 2;
  const target = timeline[index] + seconds;
  let next = index;
  if (seconds > 0) {
    do next++; while (next < last && timeline[next] < target);
  } else {
    do next--; while (next > 0 && timeline[next] > target);
  }
  return Math.min(Math.max(next, 0), Math.max(last, 0));
}

export const SPEECH_RATES = [0.75, 1, 1.25, 1.5, 1.75, 2];

type VoiceInfo = Pick<SpeechSynthesisVoice, 'name' | 'lang'>;

/** "Microsoft Aria Online (Natural) - English (United States)" becomes "Aria (Natural) · US". */
export function voiceLabel({ name, lang }: VoiceInfo): string {
  const short = name.replace(/^Microsoft /, '').replace(/ Online(?= \()/, '').replace(/ - .+$/, '').trim();
  const region = lang.split(/[-_]/)[1]?.toUpperCase();
  return region && !name.startsWith('Google') ? `${short} · ${region}` : short;
}

/** Voices that speak the story's language, in reading order for a menu. */
export function voicesFor<T extends VoiceInfo>(voices: T[], lang: string): T[] {
  return voices
    .filter(voice => voice.lang.toLowerCase().split(/[-_]/)[0] === lang)
    .sort((a, b) => voiceLabel(a).localeCompare(voiceLabel(b)));
}

export function formatSpeechTime(seconds: number): string {
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
