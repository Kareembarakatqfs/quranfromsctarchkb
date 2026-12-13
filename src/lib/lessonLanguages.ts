// Language picker for the site and the lesson slides. Pure helpers, no React.
import table from "@/lib/slideTranslations.json";
import { CONTENT } from "@/lib/i18n/content";
import type { Deck, Slide } from "@/lib/slideDeck";

export const LANGUAGES = [
  { code: "en", name: "English" },
  { code: "ar", name: "العربية" },
  { code: "ur", name: "اردو" },
  { code: "pa", name: "ਪੰਜਾਬੀ" },
  { code: "es", name: "Español" },
  { code: "fr", name: "Français" },
  { code: "de", name: "Deutsch" },
  { code: "nl", name: "Nederlands" },
  { code: "id", name: "Bahasa Indonesia" },
  { code: "bn", name: "বাংলা" },
  { code: "zh", name: "简体中文" },
  { code: "ms", name: "Bahasa Melayu" },
  { code: "tr", name: "Türkçe" },
  { code: "mn", name: "Монгол" },
] as const;

export type LangCode = (typeof LANGUAGES)[number]["code"];
export const DEFAULT_LANG: LangCode = "en";
export const LANG_STORAGE_KEY = "qfs-language";

export const isLangCode = (v: unknown): v is LangCode => LANGUAGES.some((l) => l.code === v);
export const isRtlLang = (c: LangCode) => c === "ar" || c === "ur";

/** Saved choice on this device. Storage can be blocked, so every access is guarded. */
export function readLang(): LangCode {
  try {
    const v = window.localStorage.getItem(LANG_STORAGE_KEY);
    return isLangCode(v) ? v : DEFAULT_LANG;
  } catch {
    return DEFAULT_LANG;
  }
}
export function saveLang(c: LangCode) {
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, c);
  } catch {
    /* Storage can be blocked. */
  }
}

// Quiz options are always Arabic letters, so no transliterated names reach the student.
const QUIZ_LETTERS: Record<string, string> = {
  Saad: "ص", Seen: "س", Baa: "ب", Daal: "د", Zaa: "ظ", Zay: "ز", Dhaal: "ذ", Raa: "ر", Waw: "و",
  Taa: "ط", "Ṭaa": "ط", Kaaf: "ك", Khaa: "خ", Jeem: "ج", Haa: "ح", Ayn: "ع", Ghayn: "غ", Faa: "ف",
  Qaaf: "ق", Noon: "ن", Daad: "ض", Meem: "م", Laam: "ل", Yaa: "ي",
};

type Row = { en: string } & Partial<Record<LangCode, string>>;
const rows = table as Row[];
const byEnglish = new Map(rows.map((r) => [r.en, r]));

/** Translate one English lesson string. Unknown strings and English come back unchanged. */
export function tr(text: string, lang: LangCode): string {
  if (lang === "en") return text;
  return byEnglish.get(text)?.[lang] ?? CONTENT[text]?.[lang as Exclude<LangCode, "en">] ?? text;
}

function translateSlide(s: Slide, lang: LangCode): Slide {
  const out: Slide = { ...s };
  if (s.banner) {
    out.banner = { ...s.banner, title: s.banner.ar ? s.banner.title : tr(s.banner.title, lang), sub: s.banner.sub ? tr(s.banner.sub, lang) : undefined };
  }
  if (s.cells) {
    out.cells = s.cells.map((c) => {
      if (c.type === "line") return { ...c, p: tr(c.p, lang) };
      if (c.type === "demo") return { ...c, p: c.p ? tr(c.p, lang) : undefined };
      if (c.type === "cols") return { ...c, items: c.items.map((it) => ({ ...it, h: /[\\u0600-\\u06FF]/.test(it.h) ? it.h : tr(it.h, lang), p: it.p ? tr(it.p, lang) : undefined })) };
      // Some slide headings and examples are stored in the same "ar" field
      // as Arabic script. Translate Latin/English text, but preserve Arabic.
      if ("ar" in c && c.ar && !/[\\u0600-\\u06FF]/.test(c.ar)) {
        return { ...c, ar: tr(c.ar, lang) };
      }
      return c;
    });
  }
  if (s.quiz) {
    out.quiz = {
      ...s.quiz,
      prompt: tr(s.quiz.prompt, lang),
      options: s.quiz.options.map((o) => {
        const letter = o.ar ?? QUIZ_LETTERS[o.label];
        // Show the letter alone, so there is no English name next to it.
        return letter ? { ...o, ar: letter, label: "" } : { ...o, label: tr(o.label, lang) };
      }),
    };
  }
  return out;
}

/** The same deck with its text in the chosen language. The deck itself is not changed. */
export function translateDeck(deck: Deck, lang: LangCode): Deck {
  return { ...deck, slides: deck.slides.map((s) => translateSlide(s, lang)) };
}
