import { CheckCircle2, XCircle } from "lucide-react";
import { Card } from "@/components/PageShell";
import { useLanguage } from "@/components/LanguageProvider";

export type ResultItem = {
  question_id: string;
  prompt: string;
  prompt_arabic: string | null;
  options: string[];
  chosen: number | null;
  correct_index: number;
  is_correct: boolean;
  explanation: string;
};

export const hasArabic = (s: string) => /[\u0600-\u06FF]/.test(s);

export function ScoreSummary({ correct, total, percentage }: { correct: number; total: number; percentage: number }) {
  const { t } = useLanguage();
  return (
    <Card className="text-center">
      <p className="arabic text-2xl text-gold" lang="ar">{percentage >= 80 ? "مَا شَاءَ ٱللَّه" : "أَحْسَنْت"}</p>
      <p className="mt-2 text-6xl font-bold text-teal">{percentage}%</p>
      <p className="mt-2 text-lg">{t("{correct} out of {total} correct", { correct, total })}</p>
    </Card>
  );
}

export function ResultsList({ results }: { results: ResultItem[] }) {
  const { t } = useLanguage();
  return (
    <div className="mt-6 space-y-4">
      {results.map((r, i) => (
        <Card key={r.question_id} className={r.is_correct ? "border-success/40" : "border-destructive/40"}>
          <div className="flex items-start gap-3">
            {r.is_correct ? <CheckCircle2 className="mt-1 size-6 shrink-0 text-success" /> : <XCircle className="mt-1 size-6 shrink-0 text-destructive" />}
            <div className="flex-1">
              <p className="font-semibold text-brown">{i + 1}. {t(r.prompt)}</p>
              {r.prompt_arabic && <p className="arabic mt-1 text-4xl text-brown" lang="ar" dir="rtl">{r.prompt_arabic}</p>}
              <p className="mt-2 text-sm">
                {t("Your answer:")} <Opt s={r.chosen !== null ? t(r.options[r.chosen]) : t("No answer")} />
                {!r.is_correct && <> · {t("Correct answer:")} <Opt s={t(r.options[r.correct_index])} /></>}
              </p>
              {!r.is_correct && r.explanation && <p className="mt-2 rounded-lg bg-secondary/50 p-3 text-sm text-secondary-foreground">{t(r.explanation)}</p>}
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}

function Opt({ s }: { s?: string }) {
  if (!s) return <strong>—</strong>;
  return hasArabic(s) ? <strong className="arabic text-xl" lang="ar" dir="rtl">{s}</strong> : <strong>{s}</strong>;
}
