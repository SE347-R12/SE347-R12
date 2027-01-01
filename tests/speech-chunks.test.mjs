import { describe, expect, it } from 'vitest';
import { formatSpeechTime, skipChunks, speechTimeline, splitSpeech } from '../src/lib/speechChunks.ts';

describe('speech playlist', () => {
  it('splits by block and sentence without losing words, and caps long sentences', () => {
    expect(splitSpeech('A headline\n\nFirst sentence. Second one!\n***')).toEqual(['A headline', 'First sentence.', 'Second one!']);
    const long = 'word '.repeat(200).trim();
    const chunks = splitSpeech(long);
    expect(chunks.every(chunk => chunk.length <= 240)).toBe(true);
    expect(chunks.join(' ')).toBe(long);
  });

  it('skips by estimated time, moves at least one sentence and stays in range', () => {
    const timeline = speechTimeline(Array(10).fill('x'.repeat(75))); // 5 s each
    expect(timeline.at(-1)).toBe(50);
    expect(skipChunks(timeline, 2, 15)).toBe(5);
    expect(skipChunks(timeline, 5, -15)).toBe(2);
    expect(skipChunks(timeline, 9, 15)).toBe(9);
    expect(skipChunks(timeline, 0, -15)).toBe(0);
    expect(skipChunks(speechTimeline(['x'.repeat(600), 'y']), 0, 15)).toBe(1);
  });

  it('formats estimated time', () => expect(formatSpeechTime(65.4)).toBe('1:05'));
});
