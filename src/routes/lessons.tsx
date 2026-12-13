import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { BookOpen, Search, Presentation, PlayCircle, ClipboardCheck, CheckCircle2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader, Loading, ErrorNote, SampleBadge } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth";
import { useLanguage } from "@/components/LanguageProvider";
import { tr } from "@/lib/lessonLanguages";
import { localeFor } from "@/lib/i18n";

export const Route = createFileRoute("/lessons")({
  head: () => ({
    meta: [
      { title: "Lessons — Quran From Scratch" },
      { name: "description", content: "Your Arabic learning journey: every Quran From Scratch lesson in order." },
      { property: "og:title", content: "Lessons — Quran From Scratch" },
      { property: "og:description", content: "Your Arabic learning journey: every Quran From Scratch lesson in order." },
    ],
  }),
  component: Lessons,
});

function Lessons() {
  const { user } = useAuth();
  const { lang, t, rich } = useLanguage();
  const [q, setQ] = useState("");
  const { data, isLoading, error } = useQuery({
    queryKey: ["public-lessons"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("public_lessons");
      if (error) throw error;
      return data;
    },
  });
  const { data: done } = useQuery({
    queryKey: ["progress", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("lesson_progress").select("lesson_id,completed").eq("user_id", user!.id);
      return new Set((data ?? []).filter((r) => r.completed).map((r) => r.lesson_id));
    },
  });

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return data ?? [];
    return (data ?? []).filter((l) => {
      const title = tr(l.title, lang).toLowerCase();
      const description = t(l.description).toLowerCase();
      return title.includes(s) || description.includes(s) || l.title.toLowerCase().includes(s) || l.description.toLowerCase().includes(s);
    });
  }, [data, q, lang, t]);

  return (
    <>
      <PageHeader eyebrow="رِحْلَتُكَ" title="Your Arabic Learning Journey">
        <p>{t("Work through the lessons in order — each one builds on the last. Watch the video, open the slides, then test yourself.")}</p>
        <div className="relative mx-auto mt-6 max-w-md">
          <Search className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search lessons…")} className="h-12 rounded-full bg-card pl-11" aria-label={t("Search lessons")} />
        </div>
      </PageHeader>
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12">
        {!user && (
          <p className="mb-6 rounded-xl border border-sky bg-secondary/50 p-4 text-center text-sm text-secondary-foreground">
            {rich("{login} or {register} to open videos, slides and tests.", {
              login: <Link to="/login" className="font-semibold underline">{t("Log in")}</Link>,
              register: <Link to="/register" className="font-semibold underline">{t("register")}</Link>,
            })}
          </p>
        )}
        {isLoading && <Loading />}
        {error && <ErrorNote>{t("Lessons could not be loaded. Please refresh the page.")}</ErrorNote>}
        {data && filtered.length === 0 && <p className="py-12 text-center text-muted-foreground">{q ? t("No lessons match your search.") : t("No lessons have been published yet.")}</p>}
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((l, i) => (
            <article key={l.id} className="group flex flex-col rounded-t-[90px] rounded-b-2xl border border-gold/30 bg-card p-6 pt-10 shadow-soft transition-all hover:-translate-y-1 hover:border-gold/60 animate-fade-up" style={{ animationDelay: `${i * 0.05}s` }}>
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold text-secondary-foreground">{t("Lesson {n}", { n: i + 1 })}</span>
                {done?.has(l.id) && <span className="flex items-center gap-1 text-xs font-semibold text-success"><CheckCircle2 className="size-4" /> {t("Completed")}</span>}
              </div>
              <h2 className="mt-3 text-2xl font-bold">
                {user ? <Link to="/learn/$lessonId" params={{ lessonId: l.id }} className="transition-colors hover:text-primary">{tr(l.title, lang)}</Link> : tr(l.title, lang)}
              </h2>
              {l.is_sample && <div className="mt-1"><SampleBadge /></div>}
              <p className="mt-2 flex-1 text-sm text-muted-foreground">{t(l.description)}</p>
              {l.lesson_date && <p className="mt-2 text-xs text-brown">{new Date(l.lesson_date).toLocaleDateString(localeFor(lang), { dateStyle: "long" })}</p>}
              <div className="mt-5 flex flex-col gap-2">
                {user ? (
                  <Button asChild variant="gold"><Link to="/learn/$lessonId" params={{ lessonId: l.id }}><BookOpen /> {t("Open Lesson")}</Link></Button>
                ) : (
                  <Button asChild variant="gold"><Link to="/login"><BookOpen /> {t("Open Lesson")}</Link></Button>
                )}
                <ResBtn ok={l.has_slides} user={!!user} id={l.id} icon={<Presentation />} label="Open Slides" loginLabel="Log in to open slides" missing="Slides Coming Soon" hash="slides" />
                <ResBtn ok={l.has_video} user={!!user} id={l.id} icon={<PlayCircle />} label="Watch Video" loginLabel="Log in to watch video" missing="Video Coming Soon" hash="video" />
                {l.has_test && (
                  user ? (
                    <Button asChild variant="gold"><Link to="/test/$lessonId" params={{ lessonId: l.id }}><ClipboardCheck /> {t("Take Test")}</Link></Button>
                  ) : (
                    <Button asChild variant="gold"><Link to="/login"><ClipboardCheck /> {t("Log in to take test")}</Link></Button>
                  )
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </>
  );
}

function ResBtn({ ok, user, id, icon, label, loginLabel, missing, hash }: { ok: boolean; user: boolean; id: string; icon: React.ReactNode; label: string; loginLabel: string; missing: string; hash: string }) {
  const { t } = useLanguage();
  if (!ok) return <Button variant="outline" disabled>{icon} {t(missing)}</Button>;
  if (!user) return <Button asChild variant="outline"><Link to="/login">{icon} {t(loginLabel)}</Link></Button>;
  return <Button asChild variant="outline"><Link to="/learn/$lessonId" params={{ lessonId: id }} hash={hash}>{icon} {t(label)}</Link></Button>;
}
