import type { ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

export function PageHeader({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  const { t } = useLanguage();
  return (
    <section className="relative overflow-hidden bg-hero">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 py-14 text-center animate-fade-up">
        {eyebrow && <p className="arabic text-2xl text-gold" lang="ar">{eyebrow}</p>}
        <h1 className="mt-2 text-4xl font-bold sm:text-5xl">{t(title)}</h1>
        {children && <div className="mx-auto mt-4 max-w-2xl text-muted-foreground">{children}</div>}
      </div>
    </section>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-gold/30 bg-card p-6 shadow-soft ${className}`}>{children}</div>;
}

export function Loading({ label }: { label?: string }) {
  const { t } = useLanguage();
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground" role="status">
      <Loader2 className="size-5 animate-spin" /> {label ?? t("Loading…")}
    </div>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive" role="alert">{children}</div>;
}

export function SampleBadge() {
  const { t } = useLanguage();
  return <span className="rounded-full border border-gold/60 bg-accent px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-accent-foreground">{t("Sample – needs review")}</span>;
}
