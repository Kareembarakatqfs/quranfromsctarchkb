import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Trophy, ArrowRight, UserCog, Mic } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, Loading, ErrorNote } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { useAuth, useProfile } from "@/lib/auth";
import { useLanguage } from "@/components/LanguageProvider";
import { tr } from "@/lib/lessonLanguages";
import { localeFor } from "@/lib/i18n";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Your Dashboard — Quran From Scratch" }, { name: "robots", content: "noindex" }] }),
  component: Dashboard,
});

function Dashboard() {
  const { user } = useAuth();
  const { data: profile } = useProfile();
  const { lang, t, rich } = useLanguage();
  const { data, isLoading, error } = useQuery({
    queryKey: ["dashboard", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const [lessons, progress, attempts] = await Promise.all([
        supabase.from("lessons").select("id,title,sort_order").eq("published", true).order("sort_order").order("created_at"),
        supabase.from("lesson_progress").select("*").eq("user_id", user!.id).order("last_viewed_at", { ascending: false }),
        supabase.from("test_attempts").select("id,percentage,correct_count,total,created_at,test_id,tests(title)").eq("user_id", user!.id).order("created_at", { ascending: false }).limit(10),
      ]);
      if (lessons.error) throw lessons.error;
      if (progress.error) throw progress.error;
      if (attempts.error) throw attempts.error;
      return { lessons: lessons.data, progress: progress.data, attempts: attempts.data };
    },
  });

  if (isLoading) return <Loading />;
  if (error || !data) return <div className="mx-auto max-w-3xl p-6"><ErrorNote>{t("Your dashboard could not be loaded. Please refresh.")}</ErrorNote></div>;

  const lessonNum = new Map<string, number>(data.lessons.map((l, i) => [l.id, i + 1]));
  const lessonTitle = new Map<string, string>(data.lessons.map((l) => [l.id, l.title]));
  const completed = new Set(data.progress.filter((p) => p.completed && lessonNum.has(p.lesson_id)).map((p) => p.lesson_id));
  const total = data.lessons.length;
  const pct = total ? Math.round((completed.size / total) * 100) : 0;
  const next = data.lessons.find((l) => !completed.has(l.id));
  const recent = data.progress.filter((p) => lessonNum.has(p.lesson_id)).slice(0, 5);
  const avg = data.attempts.length ? Math.round(data.attempts.reduce((a, b) => a + b.percentage, 0) / data.attempts.length) : null;

  return (
    <div className="bg-hero">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10">
        <div className="flex flex-wrap items-end justify-between gap-4 animate-fade-up">
          <div>
            <p className="arabic text-2xl text-gold" lang="ar">مَرْحَبًا</p>
            <h1 className="text-4xl font-bold">{t("Welcome back, {name}!", { name: profile?.first_name || t("student") })}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="gold"><Link to="/live-practice"><Mic /> {t("Live Practice")}</Link></Button>
            <Button asChild variant="outline"><Link to="/account"><UserCog /> {t("My account")}</Link></Button>
          </div>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <h2 className="text-2xl font-bold">{t("Your Learning Progress")}</h2>
            <div className="mt-4 h-4 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-gold-gradient transition-[width] duration-1000" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{t("{completed} of {total} lessons completed", { completed: completed.size, total })}</p>
            <div className="mt-6 rounded-xl border border-sky bg-secondary/40 p-4">
              {next ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-teal">{t("Next recommended lesson")}</p>
                    <p className="text-lg font-semibold text-brown">{t("Lesson {n}: {title}", { n: lessonNum.get(next.id) ?? "", title: tr(next.title, lang) })}</p>
                  </div>
                  <Button asChild variant="gold"><Link to="/learn/$lessonId" params={{ lessonId: next.id }}>{t("Continue learning")} <ArrowRight /></Link></Button>
                </div>
              ) : total ? (
                <p className="font-semibold text-success">{t("You've completed every lesson so far. Ma sha Allah! Review any lesson below.")}</p>
              ) : (
                <p>{t("No lessons have been published yet.")}</p>
              )}
            </div>
          </Card>
          <Card>
            <Trophy className="size-8 text-gold" />
            <h2 className="mt-2 text-2xl font-bold">{t("Test results")}</h2>
            <p className="mt-2 text-4xl font-bold text-teal">{avg === null ? "—" : `${avg}%`}</p>
            <p className="text-sm text-muted-foreground">{data.attempts.length ? t("Average score across your last {count} attempts", { count: data.attempts.length }) : t("Average score")}</p>
            {data.attempts[0] && (
              <p className="mt-3 text-sm">{t("Latest:")} <strong>{t(data.attempts[0].tests?.title ?? "")}</strong> — {data.attempts[0].percentage}%</p>
            )}
          </Card>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <Card>
            <h2 className="text-2xl font-bold">{t("Recently studied")}</h2>
            {recent.length === 0 ? (
              <p className="mt-3 text-muted-foreground">{rich("You haven't opened a lesson yet. {link}.", { link: <Link to="/lessons" className="text-primary underline">{t("Start with Lesson 1")}</Link> })}</p>
            ) : (
              <ul className="mt-3 divide-y divide-border">
                {recent.map((p) => (
                  <li key={p.lesson_id} className="flex items-center justify-between gap-2 py-3">
                    <Link to="/learn/$lessonId" params={{ lessonId: p.lesson_id }} className="flex items-center gap-2 font-medium text-brown hover:text-primary">
                      <BookOpen className="size-4 text-teal" /> {t("Lesson {n}: {title}", { n: lessonNum.get(p.lesson_id) ?? "", title: tr(lessonTitle.get(p.lesson_id) ?? "", lang) })}
                    </Link>
                    <span className={`text-xs font-semibold ${p.completed ? "text-success" : "text-muted-foreground"}`}>{p.completed ? t("Completed") : t("In progress")}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card>
            <h2 className="text-2xl font-bold">{t("Previous attempts")}</h2>
            {data.attempts.length === 0 ? (
              <p className="mt-3 text-muted-foreground">{t("No tests taken yet.")}</p>
            ) : (
              <ul className="mt-3 divide-y divide-border">
                {data.attempts.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-2 py-3">
                    <div>
                      <p className="font-medium text-brown">{t(a.tests?.title ?? "")}</p>
                      <p className="text-xs text-muted-foreground">{new Date(a.created_at).toLocaleString(localeFor(lang), { dateStyle: "medium", timeStyle: "short" })}</p>
                    </div>
                    <Link to="/results/$attemptId" params={{ attemptId: a.id }} className="rounded-full bg-secondary px-3 py-1 text-sm font-bold text-secondary-foreground hover:bg-sky">
                      {a.percentage}% ({a.correct_count}/{a.total})
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
