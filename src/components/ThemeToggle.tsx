import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/components/ThemeProvider";
import { useLanguage } from "@/components/LanguageProvider";

export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const { t } = useLanguage();
  const label = theme === "dark" ? t("Switch to light mode") : t("Switch to dark mode");
  return (
    <Button type="button" variant="ghost" size="icon" className="min-h-11 min-w-11 shrink-0" onClick={toggle} aria-label={label} title={label}>
      {theme === "dark" ? <Sun aria-hidden className="size-5" /> : <Moon aria-hidden className="size-5" />}
    </Button>
  );
}