// Site-wide UI translation. Keys are the English text. A missing translation falls back to English.
import type { LangCode } from "@/lib/lessonLanguages";
import type { Dict, NonEnglish } from "@/lib/i18n/types";
import { CHROME } from "@/lib/i18n/chrome";
import { LESSONS_LIST } from "@/lib/i18n/lessons-list";
import { LETTER_RUSH } from "@/lib/i18n/letter-rush";
import { STUDENT_LESSON } from "@/lib/i18n/student-lesson";
import { STUDENT_PLAYER } from "@/lib/i18n/student-player";
import { STUDENT_DASHBOARD } from "@/lib/i18n/student-dashboard";
import { STUDENT_ACCOUNT } from "@/lib/i18n/student-account";
import { STUDENT_TEST } from "@/lib/i18n/student-test";
import { VISITOR_HOME } from "@/lib/i18n/visitor-home";
import { VISITOR_LOGIN } from "@/lib/i18n/visitor-login";
import { VISITOR_REGISTER } from "@/lib/i18n/visitor-register";
import { VISITOR_CONTACT } from "@/lib/i18n/visitor-contact";
import { EXTRAS } from "@/lib/i18n/extras";
import { PRIVACY } from "@/lib/i18n/privacy";
import { MONGOLIAN } from "@/lib/i18n/mongolian";
import { CONTENT } from "@/lib/i18n/content";

const DICT: Dict = {
  ...CONTENT, ...CHROME, ...EXTRAS, ...VISITOR_HOME, ...VISITOR_LOGIN, ...VISITOR_REGISTER, ...VISITOR_CONTACT,
  ...LESSONS_LIST, ...LETTER_RUSH, ...STUDENT_LESSON, ...STUDENT_PLAYER,
  ...STUDENT_DASHBOARD, ...STUDENT_ACCOUNT, ...STUDENT_TEST, ...PRIVACY, ...MONGOLIAN,
};

export type UiVars = Record<string, string | number>;

/** Translate one UI string. `{name}` placeholders are filled from `vars`; other `{tokens}` are left for `rich`. */
export function translateUi(text: string, lang: LangCode, vars?: UiVars): string {
  let out = text;
  if (lang !== "en") {
    const translated = DICT[text]?.[lang as NonEnglish];
    if (translated) out = translated;
  }
  if (vars) {
    for (const k of Object.keys(vars)) out = out.split(`{${k}}`).join(String(vars[k]));
  }
  return out;
}

/** Browser locale used for dates and times in each language. English keeps the browser's own choice. */
const LOCALES: Record<LangCode, string | undefined> = {
  en: undefined, ar: "ar", ur: "ur", pa: "pa", es: "es", fr: "fr", de: "de", nl: "nl",
  id: "id", bn: "bn", zh: "zh-CN", ms: "ms", tr: "tr", mn: "mn",
};
export const localeFor = (lang: LangCode): string | undefined => LOCALES[lang];

export const UI_DICT = DICT;
export const UI_KEYS = Object.keys(DICT);
