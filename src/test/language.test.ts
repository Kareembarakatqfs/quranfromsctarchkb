import { describe, expect, it } from "vitest";
import { isLangCode, LANGUAGES, isRtlLang } from "@/lib/lessonLanguages";
import { localeFor, translateUi } from "@/lib/i18n";

describe("Mongolian language support", () => {
  it("is available in the language picker", () => {
    expect(LANGUAGES).toContainEqual({ code: "mn", name: "Монгол" });
    expect(isLangCode("mn")).toBe(true);
  });

  it("translates shared interface text and uses the Mongolian locale", () => {
    expect(translateUi("Home", "mn")).toBe("Нүүр");
    expect(localeFor("mn")).toBe("mn");
    expect(isRtlLang("mn")).toBe(false);
  });

  it("falls back to English when a Mongolian translation is missing", () => {
    expect(translateUi("A not-yet-translated sentence", "mn")).toBe("A not-yet-translated sentence");
  });
});
