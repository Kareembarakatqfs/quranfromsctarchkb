import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Loading, ErrorNote } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { ResultsList, ScoreSummary, type ResultItem } from "@/components/ResultsView";
import { useLanguage } from "@/components/LanguageProvider";
import { localeFor } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/results/$attemptId")({
  head: () => ({ meta: [{ title: "Test Results — Quran From Scratch" }, { name: "robots", content: "noindex" }] }),
  component: Results,
});

type Review = { test_title: string; lesson_id: string; allow_retake: boolean; correct: number; total: number; percentage: number; created_at: string; results: ResultItem[] };

function Results() {
  const { attemptId } = Route.useParams();
  const { lang, t } = useLanguage();
  const { data, isLoading, error } = useQuery({
    queryKey: ["attempt", attemptId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_attempt_review", { _attempt_id: attemptId });
      if (error) throw error;
      return data as unknown as Review;
    },
  });
  if (isLoading) return <Loading />;
  if (error || !data) return <div className="mx-auto max-w-3xl p-6"><ErrorNote>{t("This result could not be found.")}</ErrorNote></div>;
  return (
    <div className="bg-hero">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 py-10">
        <Link to="/dashboard" className="inline-flex items-center gap-1 text-sm text-primary hover:underline"><ArrowLeft className="size-4" /> {t("Dashboard")}</Link>
        <h1 className="mt-3 text-4xl font-bold">{data.test_title}</h1>
        <p className="mb-6 text-sm text-muted-foreground">{t("Taken {date}", { date: new Date(data.created_at).toLocaleString(localeFor(lang), { dateStyle: "medium", timeStyle: "short" }) })}</p>
        <ScoreSummary correct={data.correct} total={data.total} percentage={data.percentage} />
        <ResultsList results={data.results} />
        {data.allow_retake && <Button asChild className="mt-6"><Link to="/test/$lessonId" params={{ lessonId: data.lesson_id }}><RotateCcw /> {t("Retake test")}</Link></Button>}
      </div>
    </div>
  );
}
