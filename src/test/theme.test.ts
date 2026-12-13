import { describe, expect, it } from "vitest";
import { readTheme, resolveTheme, saveTheme, THEME_STORAGE_KEY } from "@/lib/theme";

describe("Device theme selection", () => {
  it("follows the device when nothing is saved", () => {
    expect(resolveTheme(null, true)).toBe("dark");
    expect(resolveTheme(null, false)).toBe("light");
  });
  it("honours the student's explicit choice over the device", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });
  it("remembers the choice on the device", () => {
    localStorage.clear();
    saveTheme(localStorage, "dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(readTheme(localStorage)).toBe("dark");
  });
  it("continues to work when device storage is blocked", () => {
    const storage = { getItem: () => { throw new Error("Blocked"); }, setItem: () => { throw new Error("Blocked"); } };
    expect(readTheme(storage)).toBeNull();
    expect(() => saveTheme(storage, "light")).not.toThrow();
  });
});