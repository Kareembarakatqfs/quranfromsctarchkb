import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Loader2, RotateCcw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, Loading, ErrorNote } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { ResultsList, ScoreSummary, hasArabic, type ResultItem } from "@/components/ResultsView";
import { useLanguage } from "@/components/LanguageProvider";

export const Route = createFileRoute("/_authenticated/test/$lessonId")({
  head: () => ({ meta: [{ title: "Test — Quran From Scratch" }, { name: "robots", content: "noindex" }] }),
  component: TestPage,
});

const typeHelp: Record<string, string> = {
  multiple_choice: "Choose the best answer.",
  letter_recognition: "Find the correct Arabic letter.",
  letter_name: "Match the Arabic letter to its name.",
  vowel_mark: "Match the vowel mark to its sound or position.",
  vowel_recognition: "Find the letter carrying the named vowel mark.",
  sound: "Choose the correct sound of the letter with its vowel mark.",
};

type Result = { correct: number; total: number; percentage: number; allow_retake: boolean; results: ResultItem[] };

function TestPage() {
  const { lessonId } = Route.useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const { t } = useLanguage();
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [i, setI] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitErr, setSubmitErr] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["test", lessonId, user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data: tests, error } = await supabase.from("tests").select("*, lessons(title)").eq("lesson_id", lessonId).eq("published", true).limit(1);
      if (error) throw error;
      const test = tests?.[0];
      if (!test) return null;
      const [{ data: qs, error: qe }, { count }] = await Promise.all([
        supabase.rpc("get_test_questions", { _test_id: test.id }),
        supabase.from("test_attempts").select("id", { count: "exact", head: true }).eq("test_id", test.id).eq("user_id", user!.id),
      ]);
      if (qe) throw qe;
      return { test, questions: qs ?? [], attempts: count ?? 0 };
    },
  });

  // Shuffle each question's option order once per load; answers always store the original index.
  const orders = useMemo(() => {
    const o: Record<string, number[]> = {};
    for (const q of data?.questions ?? []) {
      const idx = (Array.isArray(q.options) ? q.options : []).map((_: unknown, n: number) => n);
      for (let n = idx.length - 1; n > 0; n--) {
        const j = Math.floor(Math.random() * (n + 1));
        [idx[n], idx[j]] = [idx[j], idx[n]];
      }
      o[q.id] = idx;
    }
    return o;
  }, [data]);

  if (isLoading) return <Loading />;
  if (error) return <div className="mx-auto max-w-3xl p-6"><ErrorNote>{t("The test could not be loaded.")}</ErrorNote></div>;
  if (!data) return <div className="mx-auto max-w-3xl p-10 text-center"><h1 className="text-3xl font-bold">{t("No test for this lesson yet")}</h1><Button asChild className="mt-4"><Link to="/learn/$lessonId" params={{ lessonId }}>{t("Back to lesson")}</Link></Button></div>;

  const { test, questions } = data;
  const locked = !test.allow_retake && data.attempts > 0 && !result;

  const submit = async () => {
    setSubmitting(true);
    setSubmitErr("");
    const { data: res, error } = await supabase.rpc("submit_test", { _test_id: test.id, _answers: answers });
    setSubmitting(false);
    if (error) { setSubmitErr(error.message); return; }
    setResult(res as unknown as Result);
    qc.invalidateQueries({ queryKey: ["dashboard"] });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const retry = () => { setAnswers({}); setI(0); setResult(null); qc.invalidateQueries({ queryKey: ["test", lessonId] }); };

  return (
    <div className="bg-hero">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 py-10">
        <Link to="/learn/$lessonId" params={{ lessonId }} className="inline-flex items-center gap-1 text-sm text-primary hover:underline"><ArrowLeft className="size-4" /> {t("Back to lesson")}</Link>
        <h1 className="mt-3 text-4xl font-bold">{t(test.title)}</h1>
        {test.instructions && <p className="mt-2 text-muted-foreground">{t(test.instructions)}</p>}

        {result ? (
          <div className="mt-6 animate-fade-up">
            <ScoreSummary correct={result.correct} total={result.total} percentage={result.percentage} />
            <ResultsList results={result.results} />
            <div className="mt-6 flex flex-wrap gap-3">
              {result.allow_retake && <Button onClick={retry}><RotateCcw /> {t("Retry test")}</Button>}
              <Button asChild variant="outline"><Link to="/dashboard">{t("Go to dashboard")}</Link></Button>
            </div>
          </div>
        ) : locked ? (
          <Card className="mt-6 text-center"><p>{t("You have already taken this test, and it can only be taken once. You can see your result on your dashboard.")}</p><Button asChild className="mt-4"><Link to="/dashboard">{t("Dashboard")}</Link></Button></Card>
        ) : questions.length === 0 ? (
          <Card className="mt-6 text-center"><p>{t("This test has no questions yet.")}</p></Card>
        ) : (
          <QuestionStep
            key={questions[i].id}
            q={questions[i]}
            index={i}
            total={questions.length}
            chosen={answers[questions[i].id]}
            order={orders[questions[i].id] ?? []}
            onChoose={(n) => setAnswers({ ...answers, [questions[i].id]: n })}
            onPrev={() => setI(i - 1)}
            onNext={() => setI(i + 1)}
            onJump={setI}
            answered={questions.map((q) => answers[q.id] !== undefined)}
            submitting={submitting}
            onSubmit={submit}
            err={submitErr}
          />
        )}
      </div>
    </div>
  );
}

type Q = { id: string; question_type: string; prompt: string; prompt_arabic: string | null; options: unknown };

function QuestionStep(p: {
  q: Q; index: number; total: number; chosen?: number; order: number[]; onChoose: (n: number) => void; onPrev: () => void; onNext: () => void; onJump: (n: number) => void;
  answered: boolean[]; submitting: boolean; onSubmit: () => void; err: string;
}) {
  const { t } = useLanguage();
  const raw = (Array.isArray(p.q.options) ? p.q.options : []) as string[];
  const order = p.order.length === raw.length ? p.order : raw.map((_, n) => n);
  const opts = order.map((n) => raw[n]);
  const allAnswered = p.answered.every(Boolean);
  const last = p.index === p.total - 1;
  return (
    <div className="mt-6 animate-fade-up">
      <div className="flex flex-wrap gap-2" aria-label={t("Questions")}>
        {p.answered.map((a, n) => (
          <button key={n} onClick={() => p.onJump(n)} aria-label={a ? t("Question {n} (answered)", { n: n + 1 }) : t("Question {n}", { n: n + 1 })} aria-current={n === p.index}
            className={`size-9 rounded-full border text-sm font-semibold transition ${n === p.index ? "border-primary bg-primary text-primary-foreground" : a ? "border-teal bg-secondary text-secondary-foreground" : "border-border bg-card text-brown"}`}>
            {n + 1}
          </button>
        ))}
      </div>
      <Card className="mt-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-teal">{t("Question {n} of {total}", { n: p.index + 1, total: p.total })} · {t(typeHelp[p.q.question_type] ?? "Choose the best answer.")}</p>
        <h2 className="mt-2 text-2xl font-bold">{t(p.q.prompt)}</h2>
        {p.q.prompt_arabic && <p className="arabic mt-3 text-center text-7xl leading-normal text-brown" lang="ar" dir="rtl">{p.q.prompt_arabic}</p>}
        <div className="mt-5 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label={t("Answer options")}>
          {opts.map((o, n) => {
            const sel = p.chosen === order[n];
            const ar = hasArabic(o);
            return (
              <button key={n} role="radio" aria-checked={sel} onClick={() => p.onChoose(order[n])}
                className={`min-h-14 rounded-xl border-2 px-4 py-3 text-left transition-all ${sel ? "border-primary bg-secondary shadow-soft" : "border-border bg-card hover:border-gold"} ${ar ? "arabic text-center text-4xl" : "text-base"}`}
                lang={ar ? "ar" : undefined} dir={ar ? "rtl" : undefined}>
                {t(o)}
              </button>
            );
          })}
        </div>
      </Card>
      {p.err && <div className="mt-4"><ErrorNote>{t(p.err)}</ErrorNote></div>}
      <div className="mt-5 flex items-center justify-between gap-3">
        <Button variant="outline" onClick={p.onPrev} disabled={p.index === 0}><ArrowLeft /> {t("Previous")}</Button>
        {last ? (
          <Button variant="gold" onClick={p.onSubmit} disabled={!allAnswered || p.submitting} title={allAnswered ? undefined : t("Answer every question first")}>
            {p.submitting && <Loader2 className="animate-spin" />} {t("Submit Test")}
          </Button>
        ) : (
          <Button onClick={p.onNext}>{t("Next")} <ArrowRight /></Button>
        )}
      </div>
      {last && !allAnswered && <p className="mt-2 text-right text-sm text-muted-foreground">{t("Answer every question to submit.")}</p>}
    </div>
  );
}
