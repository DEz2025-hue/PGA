// Reads the voiceover for each scene out of SCRIPT.md.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { TUTORIAL_DIR } from './data.mjs';

/** Map of scene ID (e.g. "v1-signin") to { number, title, text }. */
export function loadNarration(file = path.join(TUTORIAL_DIR, 'SCRIPT.md')) {
  const scenes = new Map();
  let current = null;
  for (const raw of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const heading = raw.match(/^####\s+([\d.]+)\s+·\s+(.+?)\s+`(v\d-[a-z0-9-]+)`\s*$/);
    if (heading) {
      current = { number: heading[1], title: heading[2], text: '' };
      scenes.set(heading[3], current);
      continue;
    }
    if (/^#{1,3}\s/.test(raw)) { current = null; continue; }
    const quote = raw.match(/^>\s?(.*)$/);
    if (current && quote) current.text = `${current.text} ${quote[1]}`.trim();
  }
  return scenes;
}

/** Calm voiceover pace: about 150 words a minute. */
export const WORDS_PER_SECOND = 2.5;

export function readingMs(text) {
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.round((words / WORDS_PER_SECOND) * 1000);
}

/** Split narration into caption-sized sentences. */
export function sentences(text) {
  return text.match(/[^.!?]+[.!?]+["')]*|[^.!?]+$/g)?.map((s) => s.trim()).filter(Boolean) ?? [];
}
