import type { LangCode } from "@/lib/lessonLanguages";

/** Every language except English. Translations are optional; missing strings fall back to English. */
export type NonEnglish = Exclude<LangCode, "en">;

/** English text (the key) mapped to its translations. */
export type Dict = Record<string, Partial<Record<NonEnglish, string>>>;
