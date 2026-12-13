export type Theme = "light" | "dark";
export const THEME_STORAGE_KEY = "qfs-theme";

export function resolveTheme(saved: string | null, systemDark: boolean): Theme {
  return saved === "light" || saved === "dark" ? saved : systemDark ? "dark" : "light";
}

export function readTheme(storage: Pick<Storage, "getItem">): Theme | null {
  try {
    const saved = storage.getItem(THEME_STORAGE_KEY);
    return saved === "light" || saved === "dark" ? saved : null;
  } catch { return null; }
}

export function saveTheme(storage: Pick<Storage, "setItem">, theme: Theme): void {
  try { storage.setItem(THEME_STORAGE_KEY, theme); } catch { /* Device storage is optional. */ }
}