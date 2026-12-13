import { describe, expect, it } from "vitest";
import { pdfFooterLines, PDF_NOTICE } from "@/lib/slidesPdf";

describe("slides PDF footer", () => {
  it("names the student, their email and the download time", () => {
    const [a, b] = pdfFooterLines({ first: "Amina", surname: "Khan", email: "a@x.com", at: new Date("2026-12-01T19:51:00Z"), timeZone: "UTC" });
    expect(a).toBe(PDF_NOTICE);
    expect(b).toMatch(/^Downloaded by Amina Khan · a@x\.com · 1 Dec 2026, 19:51 UTC$/);
  });
  it("contains no site name or URL", () => {
    const [a, b] = pdfFooterLines({ first: "A", surname: "B", email: "e@e.e", at: new Date(), timeZone: "UTC" });
    expect(`${a} ${b}`).not.toMatch(/quran from scratch|https?:|youtube/i);
  });
});
