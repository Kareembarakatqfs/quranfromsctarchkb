// Pronunciation trial: pure helpers shared by the lesson page and the server route.
// No React and no network, so the browser and the server apply the same rules.
import type { Deck } from "@/lib/slideDeck";

/** The browser stops a recording after this many seconds. */
export const MAX_RECORDING_SECONDS = 8;

/** The server refuses larger uploads (about two minutes of compressed speech). */
export const MAX_RECORDING_BYTES = 1000000;

/** match: the words heard are the target. mismatch: they differ. nothing: no Arabic was heard. */
export type Verdict = "match" | "mismatch" | "nothing";

export function isVerdict(value: unknown): value is Verdict {
  return value === "match" || value === "mismatch" || value === "nothing";
}

/** Harakat, Quranic marks, tatweel, and zero-width or bidi control characters. */
const IGNORED = /[ؐ-ًؚ-ٰٟۖ-ۭـ​-‏‪-‮⁦-⁩﻿]/g;

/** Spaces and punctuation, including the Arabic comma, semicolon and question mark. */
const PUNCTUATION = /[\s.,;:!?"'()\[\]{}\-_\/\\،؛؟«»–—…]/g;

/** Makes two spellings comparable: drops diacritics, spaces and punctuation, and folds letter variants. */
export function normalizeArabic(text: string): string {
  return text
    .normalize("NFC")
    .replace(IGNORED, "")
    .replace(/[آأإٱ]/g, "ا") // alef variants -> alef
    .replace(/[ىئ]/g, "ي") // alef maksura, hamza on yeh -> yeh
    .replace(/ؤ/g, "و") // hamza on waw -> waw
    .replace(/ة/g, "ه") // taa marbuta -> heh
    .replace(PUNCTUATION, "")
    .toLowerCase();
}

/** The Arabic items a student may read: every Arabic cell and column item on the lesson's slides. */
export function arabicTargets(deck: Deck | null | undefined): string[] {
  const found = new Set<string>();
  const add = (raw: string | undefined) => {
    const text = raw?.replace(/[[\]]/g, "").trim();
    if (text && normalizeArabic(text)) found.add(text);
  };
  for (const slide of deck?.slides ?? []) {
    for (const cell of slide.cells ?? []) {
      if ("ar" in cell) add(cell.ar);
      if (cell.type === "cols") for (const item of cell.items) add(item.ar);
    }
    if (slide.interactive) {
      for (const t of slide.interactive.targets) add(t);
      // "recite in order" is graded as one recording of the whole sequence, so the
      // joined sequence itself must also be a valid target.
      if (slide.interactive.kind === "recite-order") add(slide.interactive.targets.join(" "));
    }
  }
  return Array.from(found).slice(0, 80);
}

/**
 * Compares what the speech model heard with the target. The whole recording must match.
 * Silence often comes back as an English filler phrase, so text with no Arabic letters
 * counts as nothing heard.
 */
export function judgeRecitation(target: string, heard: string): Verdict {
  if (!/[ء-ي]/.test(heard)) return "nothing";
  return normalizeArabic(heard) === normalizeArabic(target) ? "match" : "mismatch";
}
