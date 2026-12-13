import { describe, expect, it } from "vitest";
import { ALPHABET, HEAVY, QALQALAH, ROUND_SECONDS, makeQuestion, randomQuestion } from "@/lib/letterRush";

describe("Letter Rush rules", () => {
  it("runs for 60 seconds", () => { expect(ROUND_SECONDS).toBe(60); });
  it("uses the supplied seven heavy letters", () => { expect(HEAVY).toEqual(["خ", "ص", "ض", "غ", "ط", "ظ", "ق"]); });
  it("uses the supplied five echoing letters", () => { expect(QALQALAH).toEqual(["ق", "ط", "ب", "ج", "د"]); });
  for (const kind of ["letter", "heavy", "qalqalah"] as const) {
    it(`${kind} has four distinct Arabic answers with exactly one correct choice`, () => {
      let seed = 17;
      const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      for (let i = 0; i < 100; i++) {
        const q = makeQuestion(kind, rand);
        expect(q.options).toHaveLength(4);
        expect(new Set(q.options).size).toBe(4);
        expect(q.options.every((l) => ALPHABET.includes(l))).toBe(true);
        expect(q.options[q.answerIndex]).toBe(q.answer);
        if (kind === "letter") expect(q.show).toBe(q.answer);
        else {
          const group = kind === "heavy" ? HEAVY : QALQALAH;
          expect(q.options.filter((l) => group.includes(l))).toEqual([q.answer]);
          expect(q.show).toBeNull();
        }
      }
    });
  }
  it("mixes all three question kinds", () => {
    expect(randomQuestion(() => 0).kind).toBe("letter");
    expect(randomQuestion(() => 0.4).kind).toBe("heavy");
    expect(randomQuestion(() => 0.8).kind).toBe("qalqalah");
  });
});