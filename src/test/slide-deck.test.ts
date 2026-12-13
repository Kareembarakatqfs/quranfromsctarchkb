import { describe, expect, it } from "vitest";
import deckJson from "./qalqalah-deck.json";
import { cellSlot, parseMarked, rectToPct, score, validateDeck, type Deck } from "@/lib/slideDeck";

const deck = deckJson as unknown as Deck;

describe("slide deck", () => {
  it("red marks strip brackets", () => {
    expect(parseMarked("أَ[قْ]بِلْ")).toEqual([
      { text: "أَ", red: false }, { text: "قْ", red: true }, { text: "بِلْ", red: false },
    ]);
  });
  it("rtl fills each row of 3 right to left", () => {
    expect([0, 1, 2, 3, 4, 5].map((i) => cellSlot(i, 3, true))).toEqual([2, 1, 0, 5, 4, 3]);
    expect(cellSlot(1, 3, false)).toBe(1);
  });
  it("converts pixel rects to percent", () => {
    expect(rectToPct([600, 132, 1500, 302], 2100, 1170)).toEqual({ left: 28.571, top: 11.282, width: 42.857, height: 14.53 });
  });
  it("accepts the Qalqalah deck and rejects bad input", () => {
    expect(validateDeck(deck).ok).toBe(true);
    expect(validateDeck("{not json").ok).toBe(false);
    expect(validateDeck({ slides: [{ layout: "nope" }] }).ok).toBe(false);
  });
  it("scores 4/4 as perfect", () => {
    expect(score(deck, { 5: 0, 6: 0, 7: 2, 8: 1 })).toEqual({ correct: 4, total: 4, perfect: true });
    expect(score(deck, { 5: 1, 6: 0 }).correct).toBe(1);
  });
});
