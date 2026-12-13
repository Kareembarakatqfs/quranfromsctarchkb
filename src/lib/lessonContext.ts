// Builds the plain-text lesson context the lesson assistant answers from. Pure, no React.
import type { Deck } from "@/lib/slideDeck";

const clean = (s: string) => s.replace(/[[\]]/g, "").trim();

export function deckText(deck: Deck | null | undefined): string {
  if (!deck?.slides) return "";
  return deck.slides
    .map((s, i) => {
      const parts: string[] = [];
      if (s.banner?.title) parts.push(clean(s.banner.title) + (s.banner.sub ? ` — ${clean(s.banner.sub)}` : ""));
      for (const c of s.cells ?? []) {
        if ("ar" in c && c.ar) parts.push(clean(c.ar) + ("ref" in c && c.ref ? ` (${c.ref.surah} ${c.ref.ayah})` : ""));
        if ("p" in c && c.p) parts.push(clean(c.p));
        if (c.type === "cols") for (const it of c.items) parts.push([it.h, it.ar, it.p].filter(Boolean).map((x) => clean(x!)).join(": "));
      }
      if (s.quiz) {
        const right = s.quiz.options.find((o) => o.correct);
        parts.push(`Practice question: ${clean(s.quiz.prompt)}${s.quiz.show ? ` ${clean(s.quiz.show)}` : ""}${right ? ` (answer: ${clean(right.ar ?? right.label)})` : ""}`);
      }
      return parts.length ? `Slide ${i + 1}: ${parts.join(" | ")}` : "";
    })
    .filter(Boolean)
    .join("\n");
}

export function lessonContext(l: { title: string; description: string; objectives: string; slide_deck: unknown }): string {
  const deck = l.slide_deck as Deck | null;
  return [
    `Lesson title: ${l.title}`,
    l.description && `Description: ${l.description}`,
    l.objectives && `Objectives:\n${l.objectives}`,
    deckText(deck) && `Slides:\n${deckText(deck)}`,
  ].filter(Boolean).join("\n\n");
}
