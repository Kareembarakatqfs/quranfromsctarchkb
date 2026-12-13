// Letter Rush: question logic. Pure functions, no React, no browser APIs.
// Letters and groups come from the Heavy Letters and Qalqalah lessons.
export const ALPHABET: readonly string[] = [
  "ا", "ب", "ت", "ث", "ج", "ح", "خ", "د", "ذ", "ر", "ز", "س", "ش", "ص",
  "ض", "ط", "ظ", "ع", "غ", "ف", "ق", "ك", "ل", "م", "ن", "ه", "و", "ي",
];
export const HEAVY: readonly string[] = ["خ", "ص", "ض", "غ", "ط", "ظ", "ق"];
export const QALQALAH: readonly string[] = ["ق", "ط", "ب", "ج", "د"];
export type QuestionKind = "letter" | "heavy" | "qalqalah";
export type Question = {
  kind: QuestionKind;
  prompt: string;
  show: string | null;
  options: string[];
  answer: string;
  answerIndex: number;
};
const PROMPTS: Record<QuestionKind, string> = {
  letter: "Which letter is this?",
  heavy: "Which letter is heavy?",
  qalqalah: "Which letter echoes?",
};
function pick<T>(items: readonly T[], rand: () => number): T {
  const item = items[Math.floor(rand() * items.length)];
  if (item === undefined) throw new Error("Cannot pick from an empty pool.");
  return item;
}
function shuffle<T>(items: T[], rand: () => number): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const left = a[i];
    const right = a[j];
    if (left === undefined || right === undefined) throw new Error("Invalid shuffle index.");
    a[i] = right;
    a[j] = left;
  }
  return a;
}
function distractors(pool: readonly string[], exclude: readonly string[], count: number, rand: () => number): string[] {
  const candidates = pool.filter((l) => !exclude.includes(l));
  return shuffle(candidates, rand).slice(0, count);
}
export function makeQuestion(kind: QuestionKind, rand: () => number = Math.random): Question {
  let answer: string;
  let wrong: string[];
  let show: string | null = null;
  if (kind === "letter") {
    answer = pick(ALPHABET, rand);
    show = answer;
    wrong = distractors(ALPHABET, [answer], 3, rand);
  } else if (kind === "heavy") {
    answer = pick(HEAVY, rand);
    wrong = distractors(ALPHABET, HEAVY, 3, rand);
  } else {
    answer = pick(QALQALAH, rand);
    wrong = distractors(ALPHABET, QALQALAH, 3, rand);
  }
  const options = shuffle([answer, ...wrong], rand);
  return { kind, prompt: PROMPTS[kind], show, options, answer, answerIndex: options.indexOf(answer) };
}
export function randomQuestion(rand: () => number = Math.random): Question {
  const kinds: QuestionKind[] = ["letter", "heavy", "qalqalah"];
  return makeQuestion(pick(kinds, rand), rand);
}
export const ROUND_SECONDS = 60;