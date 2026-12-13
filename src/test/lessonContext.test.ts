import { describe, expect, it } from "vitest";
import { lessonContext } from "@/lib/lessonContext";

describe("lessonContext", () => {
  it("includes title, objectives and slide text with brackets stripped", () => {
    const ctx = lessonContext({ title: "Qalqalah", description: "Echo letters", objectives: "Know the five letters",
      slide_deck: { slides: [{ layout: "two-wide", banner: { title: "Rule" }, cells: [{ type: "big", ar: "أَ[بْ]" }] }] } });
    expect(ctx).toContain("Lesson title: Qalqalah");
    expect(ctx).toContain("Know the five letters");
    expect(ctx).toContain("Slide 1: Rule | أَبْ");
  });
});
