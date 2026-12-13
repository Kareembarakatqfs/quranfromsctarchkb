// Slide deck format for the in-site Lesson Player. Pure helpers, no React.

export type Rect = [number, number, number, number];
export type CellBlock = (
  | { type: "big" | "letter" | "phrase" | "head"; ar: string }
  | { type: "word"; ar: string; ref?: { surah: string; ayah: string } }
  | { type: "line"; p: string }
  | { type: "demo"; ar: string; p?: string }
  | { type: "cols"; items: { h: string; ar?: string; p?: string }[] }
) & {
  /** When set, this cell stays hidden until the slide has been clicked/advanced
   * this many times (a Google Slides / Canva style "click to reveal" build).
   * Cells with no `reveal` are always shown immediately. */
  reveal?: number;
};
export type QuizOption = { label: string; ar?: string; correct?: boolean };
/** A non-quiz interactive slide. "alphabet-overview" shows the full alphabet with
 * this lesson's letters circled; "tap-identify" has the student tap each target
 * letter among the full alphabet, turning it green when right and flashing red
 * when wrong; "read-aloud-quiz" has the student say each target letter aloud,
 * graded by speech recognition, with a limited clue budget; "recite-order" has
 * the student recite all targets in order from memory. */
export type Interactive = { kind: "alphabet-overview" | "tap-identify" | "read-aloud-quiz" | "recite-order"; targets: string[] };
export type Slide = {
  layout: LayoutName;
  rtl?: boolean;
  banner?: { title: string; ar?: boolean; sub?: string };
  cells?: CellBlock[];
  quiz?: { prompt: string; show?: string; showWord?: boolean; listen?: boolean; options: QuizOption[] };
  results?: boolean;
  interactive?: Interactive;
};
export type Deck = { course?: string; title?: string; slides: Slide[] };
export type LayoutName = "two-wide" | "six-boxes" | "grid-3x4";

type Layout = { w: number; h: number; bg: string; cols: number; banner: Rect; cells: Rect[]; left: Rect; right: Rect };

const twoCircles = { left: [163, 592, 112, 156] as Rect, right: [1937, 592, 112, 156] as Rect };
export const LAYOUTS: Record<LayoutName, Layout> = {
  "two-wide": { w: 2100, h: 1170, bg: "bg-two-wide", cols: 1, banner: [600, 132, 1500, 302], cells: [[294, 442, 1805, 739], [294, 819, 1805, 1116]], ...twoCircles },
  "six-boxes": {
    w: 2100, h: 1170, bg: "bg-six-boxes", cols: 3, banner: [600, 132, 1500, 302],
    cells: [[294, 442, 743, 739], [825, 442, 1274, 739], [1356, 442, 1805, 739], [294, 819, 743, 1116], [825, 819, 1274, 1116], [1356, 819, 1805, 1116]],
    ...twoCircles,
  },
  "grid-3x4": {
    w: 1674, h: 940, bg: "bg-grid-3x4", cols: 3, banner: [575, 106, 1110, 242],
    cells: [[219, 335, 620, 453], [631, 335, 1040, 453], [1050, 335, 1456, 453], [219, 463, 620, 580], [631, 463, 1040, 580], [1050, 463, 1456, 580], [219, 590, 620, 706], [631, 590, 1040, 706], [1050, 590, 1456, 706], [219, 716, 620, 836], [631, 716, 1040, 836], [1050, 716, 1456, 836]],
    left: [131, 471, 84, 126], right: [1543, 471, 84, 126],
  },
};

export type Box = { left: number; top: number; width: number; height: number };
/** [x1,y1,x2,y2] in image pixels -> % of image. */
export function rectToPct([x1, y1, x2, y2]: Rect, w: number, h: number): Box {
  const r = (n: number) => Math.round(n * 1000) / 1000;
  return { left: r((x1 / w) * 100), top: r((y1 / h) * 100), width: r(((x2 - x1) / w) * 100), height: r(((y2 - y1) / h) * 100) };
}
/** [cx,cy,w,h] centre rect -> % of image. */
export function circleToPct([cx, cy, cw, ch]: Rect, w: number, h: number): Box {
  return rectToPct([cx - cw / 2, cy - ch / 2, cx + cw / 2, cy + ch / 2], w, h);
}

/** Which layout cell slot the i-th block goes in. rtl fills each row right-to-left. */
export function cellSlot(i: number, cols: number, rtl?: boolean): number {
  if (!rtl || cols <= 1) return i;
  const row = Math.floor(i / cols);
  return row * cols + (cols - 1 - (i % cols));
}

/** "أَ[قْ]بِلْ" -> segments; bracketed parts are marked red, brackets removed. */
export function parseMarked(s: string): { text: string; red: boolean }[] {
  const out: { text: string; red: boolean }[] = [];
  const re = /\[([^\]]*)\]/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push({ text: s.slice(last, m.index), red: false });
    if (m[1]) out.push({ text: m[1], red: true });
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push({ text: s.slice(last), red: false });
  return out;
}

export function quizIndexes(deck: Deck): number[] {
  return deck.slides.map((s, i) => (s.quiz ? i : -1)).filter((i) => i >= 0);
}
export function correctIndex(q: NonNullable<Slide["quiz"]>): number {
  return q.options.findIndex((o) => o.correct);
}
export function score(deck: Deck, answers: Record<number, number>) {
  const qs = quizIndexes(deck);
  const correct = qs.filter((i) => answers[i] !== undefined && answers[i] === correctIndex(deck.slides[i].quiz!)).length;
  return { correct, total: qs.length, perfect: qs.length > 0 && correct === qs.length };
}

const BLOCK_TYPES = ["big", "line", "demo", "cols", "letter", "phrase", "word", "head"];
const str = (v: unknown) => typeof v === "string" && v.length > 0;
const INTERACTIVE_KINDS = ["alphabet-overview", "tap-identify", "read-aloud-quiz", "recite-order"];

/** The 28 letters of the Arabic alphabet, in dictionary order. */
export const ARABIC_ALPHABET = [
  "ا", "ب", "ت", "ث", "ج", "ح", "خ", "د", "ذ", "ر", "ز", "س", "ش", "ص",
  "ض", "ط", "ظ", "ع", "غ", "ف", "ق", "ك", "ل", "م", "ن", "ه", "و", "ي",
];

export function validateDeck(input: unknown): { ok: true; deck: Deck } | { ok: false; error: string } {
  let d = input;
  if (typeof d === "string") {
    try { d = JSON.parse(d); } catch { return { ok: false, error: "This is not valid JSON." }; }
  }
  if (!d || typeof d !== "object" || !Array.isArray((d as Deck).slides) || (d as Deck).slides.length === 0)
    return { ok: false, error: "The deck needs a non-empty \"slides\" list." };
  const slides = (d as Deck).slides;
  for (let i = 0; i < slides.length; i++) {
    const s = slides[i] as Slide;
    const at = `Slide ${i + 1}: `;
    if (!s || !(s.layout in LAYOUTS)) return { ok: false, error: at + "layout must be two-wide, six-boxes or grid-3x4." };
    if (s.banner && !str(s.banner.title)) return { ok: false, error: at + "banner needs a title." };
    if (s.quiz) {
      if (s.layout !== "two-wide") return { ok: false, error: at + "quiz slides must use two-wide." };
      if (!str(s.quiz.prompt)) return { ok: false, error: at + "quiz needs a prompt." };
      const o = s.quiz.options;
      if (!Array.isArray(o) || o.length < 2 || o.length > 4 || !o.every((x) => str(x?.label)))
        return { ok: false, error: at + "quiz needs 2 to 4 options, each with a label." };
      if (o.filter((x) => x.correct).length !== 1) return { ok: false, error: at + "quiz needs exactly one correct option." };
      if (s.quiz.listen && !str(s.quiz.show)) return { ok: false, error: at + "a listen-and-pick quiz needs \"show\" (the text to play aloud)." };
    } else if (s.results) {
      // no extra requirements
    } else if (s.interactive) {
      if (s.layout !== "two-wide") return { ok: false, error: at + "interactive slides must use two-wide." };
      const it = s.interactive;
      if (!INTERACTIVE_KINDS.includes(it.kind)) return { ok: false, error: at + "interactive needs a valid kind." };
      if (!Array.isArray(it.targets) || it.targets.length === 0 || !it.targets.every((x) => str(x) && /[؀-ۿ]/.test(x)))
        return { ok: false, error: at + "interactive needs a non-empty list of Arabic letters." };
    } else {
      const cells = s.cells;
      if (!Array.isArray(cells) || cells.length === 0) return { ok: false, error: at + "needs cells." };
      if (cells.length > LAYOUTS[s.layout].cells.length) return { ok: false, error: at + `too many cells for ${s.layout}.` };
      for (const c of cells) {
        if (!c || !BLOCK_TYPES.includes(c.type)) return { ok: false, error: at + "unknown cell type." };
        if (c.type === "line" ? !str(c.p) : c.type === "cols" ? !Array.isArray(c.items) : !str((c as { ar: string }).ar))
          return { ok: false, error: at + `cell "${c.type}" is missing its text.` };
        if (c.reveal !== undefined && (!Number.isInteger(c.reveal) || c.reveal < 1))
          return { ok: false, error: at + `cell "${c.type}" has an invalid reveal step.` };
      }
    }
  }
  return { ok: true, deck: d as Deck };
}
