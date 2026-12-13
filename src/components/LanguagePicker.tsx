import { Languages } from "lucide-react";
import { LANGUAGES, isLangCode } from "@/lib/lessonLanguages";
import { useLanguage } from "@/components/LanguageProvider";
import { cn } from "@/lib/utils";

/** Compact language choice. Each option shows its own language name. */
export function LanguagePicker({ className }: { className?: string }) {
  const { lang, setLang, t } = useLanguage();
  return (
    <label className={cn("relative inline-flex min-h-11 items-center gap-1 rounded-full border border-gold/60 bg-card px-3 text-sm font-medium text-brown", className)}>
      <Languages aria-hidden className="size-4 shrink-0" />
      <span className="sr-only">{t("Language")}</span>
      <select
        value={lang}
        onChange={(e) => {
          const v = e.target.value;
          if (isLangCode(v)) setLang(v);
        }}
        className="min-h-11 cursor-pointer bg-transparent pr-1 text-brown focus-visible:outline-none"
      >
        {LANGUAGES.map((l) => (
          <option key={l.code} value={l.code} lang={l.code}>{l.name}</option>
        ))}
      </select>
    </label>
  );
}
