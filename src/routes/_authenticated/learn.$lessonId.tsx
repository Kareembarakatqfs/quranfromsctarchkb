import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, ClipboardCheck, Download, ExternalLink, LayoutDashboard, Maximize } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Card, Loading, ErrorNote, SampleBadge } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { LessonPlayer } from "@/components/LessonPlayer";
import { SlidePdfButton } from "@/components/SlidePdfButton";
import { LessonAssistant } from "@/components/LessonAssistant";
import { PronunciationPractice } from "@/components/PronunciationPractice";
import { arabicTargets } from "@/lib/pronunciation";
import { validateDeck } from "@/lib/slideDeck";
import { translateDeck, tr } from "@/lib/lessonLanguages";
import { useLanguage } from "@/components/LanguageProvider";
import { useAuth, youtubeEmbed, slidesEmbed, isSafeUrl } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated/learn/$lessonId")({
  head: () => ({ meta: [{ title: "Lesson — Quran From Scratch" }, { name: "robots", content: "noindex" }] }),
  component: LessonPage,
});

async function signed(path: string | null) {
  if (!path) return null;
  const { data } = await supabase.storage.from("lesson-files").createSignedUrl(path, 120);
  return data?.signedUrl ?? null;
}

function FsBox({ label, children }: { label: string; children: React.ReactNode }) {
  const { t } = useLanguage();
  const ref = useRef<HTMLDivElement>(null);
  const [fs, setFs] = useState(false);
  useEffect(() => {
    const h = () => setFs(document.fullscreenElement === ref.current);
    document.addEventListener("fullscreenchange", h);
    return () => document.removeEventListener("fullscreenchange", h);
  }, []);
  const toggle = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await ref.current?.requestFullscreen();
    } catch {
      toast.error(t("Fullscreen is not available right now."));
    }
  };
  return (
    <div className="mt-4">
      <div ref={ref} className={fs ? "flex items-center justify-center bg-background p-2" : "aspect-video overflow-hidden rounded-xl border border-gold/30"}>
        {children}
      </div>
      <Button size="sm" variant="ghost" className="mt-2" onClick={toggle} aria-label={t(label)}>
        <Maximize /> {fs ? t("Exit fullscreen") : t("Fullscreen")}
      </Button>
    </div>
  );
}

function LessonPage() {
  const { lessonId } = Route.useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const { lang, t } = useLanguage();

  const { data, isLoading, error } = useQuery({
    queryKey: ["lesson", lessonId, user?.id],
    enabled: !!user,
    queryFn: async () => {
      const [all, lesson, tests, prog] = await Promise.all([
        supabase.from("lessons").select("id,title").eq("published", true).order("sort_order").order("created_at"),
        supabase.from("lessons").select("*").eq("id", lessonId).maybeSingle(),
        supabase.from("tests").select("id, title, instructions, test_attempts(percentage, correct_count, total, created_at)").eq("lesson_id", lessonId).eq("published", true).limit(1),
        supabase.from("lesson_progress").select("*").eq("user_id", user!.id).eq("lesson_id", lessonId).maybeSingle(),
      ]);
      if (lesson.error) throw lesson.error;
      const l = lesson.data;
      const [slideFile, downloadFile] = l ? await Promise.all([signed(l.slides_file_path), signed(l.download_file_path)]) : [null, null];
      return { all: all.data ?? [], lesson: l, test: tests.data?.[0] ?? null, progress: prog.data, slideFile, downloadFile };
    },
  });

  useEffect(() => {
    if (!user || !data?.lesson) return;
    supabase.from("lesson_progress").upsert(
      { user_id: user.id, lesson_id: lessonId, last_viewed_at: new Date().toISOString(), completed: data.progress?.completed ?? false, completed_at: data.progress?.completed_at ?? null },
      { onConflict: "user_id,lesson_id" },
    ).then(() => qc.invalidateQueries({ queryKey: ["dashboard"] }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, lessonId, !!data?.lesson]);

  const toggle = useMutation({
    mutationFn: async (completed: boolean) => {
      const { error } = await supabase.from("lesson_progress").upsert(
        { user_id: user!.id, lesson_id: lessonId, completed, completed_at: completed ? new Date().toISOString() : null, last_viewed_at: new Date().toISOString() },
        { onConflict: "user_id,lesson_id" },
      );
      if (error) throw error;
    },
    onSuccess: (_, c) => {
      toast.success(c ? t("Lesson marked as complete") : t("Lesson marked as not complete"));
      qc.invalidateQueries();
    },
    onError: () => toast.error(t("Could not save your progress. Please try again.")),
  });

  if (isLoading) return <Loading />;
  if (error) return <div className="mx-auto max-w-3xl p-6"><ErrorNote>{t("This lesson could not be loaded.")}</ErrorNote></div>;
  if (!data?.lesson) return <div className="mx-auto max-w-3xl p-6 text-center"><h1 className="text-3xl font-bold">{t("Lesson not available")}</h1><Button asChild className="mt-4"><Link to="/lessons">{t("All lessons")}</Link></Button></div>;

  const l = data.lesson;
  const idx = data.all.findIndex((x) => x.id === l.id);
  const prev = idx > 0 ? data.all[idx - 1] : null;
  const next = idx >= 0 && idx < data.all.length - 1 ? data.all[idx + 1] : null;
  const video = youtubeEmbed(l.video_url);
  const slides = slidesEmbed(l.slides_url);
  const objectives = l.objectives.split("\n").map((s) => s.trim()).filter(Boolean);
  const isDone = !!data.progress?.completed;
  const attempts = data.test?.test_attempts ?? [];
  const latest = [...attempts].sort((a, b) => ((a.created_at ?? "") < (b.created_at ?? "") ? 1 : -1))[0];
  const checked = l.slide_deck ? validateDeck(l.slide_deck) : null;
  const deck = checked?.ok ? checked.deck : null;
  const targets = arabicTargets(deck);
  const noResources = !deck && !video && !slides && !data.slideFile && !isSafeUrl(l.slides_url);

  return (
    <div className="bg-hero">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-10 sm:px-6">
        <div className="flex flex-wrap gap-4 text-sm">
          <Link to="/lessons" className="inline-flex items-center gap-1 text-primary hover:underline"><BookOpen className="size-4" /> {t("All lessons")}</Link>
          <Link to="/dashboard" className="inline-flex items-center gap-1 text-primary hover:underline"><LayoutDashboard className="size-4" /> {t("Back to dashboard")}</Link>
        </div>
        <div className="mt-4 animate-fade-up">
          <p className="text-sm font-bold uppercase tracking-wider text-teal">{t("Lesson {n}", { n: idx >= 0 ? idx + 1 : "" })}</p>
          <h1 className="text-4xl font-bold sm:text-5xl">{tr(l.title, lang)}</h1>
          {!l.published && <p className="mt-2 text-sm font-semibold text-destructive">{t("Preview — this lesson is not published.")}</p>}
          {l.is_sample && <div className="mt-2"><SampleBadge /></div>}
          <p className="mt-3 text-lg text-muted-foreground">{t(l.description)}</p>
        </div>

        {objectives.length > 0 && (
          <Card className="mt-8">
            <CardHeading>{t("Learning objectives")}</CardHeading>
            <ul className="mt-3 space-y-2">
              {objectives.map((o) => <li key={o} className="flex gap-2"><CheckCircle2 className="mt-0.5 size-5 shrink-0 text-teal" /> {t(o)}</li>)}
            </ul>
          </Card>
        )}

        <section id="video" className="mt-8 scroll-mt-24">
          <Card>
            <CardHeading>{t("Video")}</CardHeading>
            {video ? (
              <FsBox label="Watch the video fullscreen">
                <iframe src={video} title={t("{title} video", { title: tr(l.title, lang) })} className="h-full w-full" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowFullScreen loading="lazy" />
              </FsBox>
            ) : <p className="mt-2 text-muted-foreground">{t("Video coming soon — this lesson's video hasn't been added yet.")}</p>}
          </Card>
        </section>

        <section id="slides" className="mt-8 scroll-mt-24">
          <Card className="p-2! sm:p-4!">
            <CardHeading className="px-2 pt-2 sm:px-2 sm:pt-2">{t("Slides")}</CardHeading>
            {deck ? (
              <LessonPlayer deck={translateDeck(deck, lang)} lessonId={l.id} extraControls={<SlidePdfButton deck={translateDeck(deck, lang)} lessonId={l.id} title={tr(l.title, lang)} />} />
            ) : slides ? (
              <FsBox label="View the slides fullscreen">
                <iframe src={slides} title={t("{title} slides", { title: tr(l.title, lang) })} className="h-full w-full" allowFullScreen loading="lazy" />
              </FsBox>
            ) : data.slideFile && l.slides_file_path?.toLowerCase().endsWith(".pdf") ? (
              <FsBox label="View the slides fullscreen">
                <iframe src={data.slideFile} title={t("{title} slides", { title: tr(l.title, lang) })} className="h-full w-full" />
              </FsBox>
            ) : data.slideFile ? (
              <div className="mt-4">
                <Button asChild variant="outline"><a href={data.slideFile} target="_blank" rel="noopener noreferrer"><ExternalLink /> {t("Open slides")}</a></Button>
              </div>
            ) : isSafeUrl(l.slides_url) ? (
              <div className="mt-4"><Button asChild variant="outline"><a href={l.slides_url!} target="_blank" rel="noopener noreferrer"><ExternalLink /> {t("Open slides")}</a></Button></div>
            ) : <p className="mt-2 text-muted-foreground">{t("Slides coming soon.")}</p>}
          </Card>
        </section>

        {noResources && <p className="mt-4 text-center text-sm text-muted-foreground">{t("The lesson materials are not available yet. Please check back soon.")}</p>}

        <div className="mt-8 flex flex-wrap gap-3">
          {data.downloadFile && <Button asChild variant="outline"><a href={data.downloadFile} target="_blank" rel="noopener noreferrer"><Download /> {t("Download materials")}</a></Button>}
          <Button size="lg" onClick={() => toggle.mutate(!isDone)} disabled={toggle.isPending} variant={isDone ? "secondary" : "default"}>
            <CheckCircle2 /> {isDone ? t("Completed — mark as not complete") : t("Mark lesson as complete")}
          </Button>
        </div>

        <section id="ask" className="mt-8 scroll-mt-24">
          <Card>
            <CardHeading>{t("Ask about this lesson")}</CardHeading>
            <LessonAssistant lessonId={l.id} />
          </Card>
        </section>

        {targets.length > 0 && (
          <section id="pronounce" className="mt-8 scroll-mt-24">
            <Card>
              <CardHeading>{t("Practice pronunciation")}</CardHeading>
              <PronunciationPractice lessonId={l.id} targets={targets} />
            </Card>
          </section>
        )}

        <section id="test" className="mt-8 scroll-mt-24">
          <Card>
            <CardHeading>{t("Test yourself")}</CardHeading>
            {data.test ? (
              <>
                <p className="mt-2 text-sm text-muted-foreground">{data.test.instructions ? t(data.test.instructions) : t("Check how much you remember from this lesson.")}</p>
                {latest && (
                  <p className="mt-3 text-sm font-semibold text-success">
                    {t("Latest result: {percent}% ({correct} of {total} correct)", { percent: latest.percentage, correct: latest.correct_count, total: latest.total })}
                  </p>
                )}
                <Button asChild size="lg" variant="gold" className="mt-5"><Link to="/test/$lessonId" params={{ lessonId: l.id }}><ClipboardCheck /> {t("Take the test")}</Link></Button>
              </>
            ) : (
              <p className="mt-2 text-muted-foreground">{t("Test coming soon — the quiz for this lesson hasn't been added yet.")}</p>
            )}
          </Card>
        </section>

        <div className="mt-10 flex justify-between gap-3 border-t border-gold/30 pt-6">
          {prev ? <Button asChild variant="outline"><Link to="/learn/$lessonId" params={{ lessonId: prev.id }}><ArrowLeft /> {t("Previous")}</Link></Button> : <span />}
          {next ? <Button asChild variant="outline"><Link to="/learn/$lessonId" params={{ lessonId: next.id }}>{t("Next")} <ArrowRight /></Link></Button> : <span />}
        </div>
      </div>
    </div>
  );
}

function CardHeading({ children, className = "" }: { children: string; className?: string }) {
  const { t } = useLanguage();
  return (
    <div className={className}>
      <h2 className="text-2xl font-bold">{t(children)}</h2>
      <div aria-hidden className="mt-2 h-0.5 w-12 rounded-full bg-gold" />
    </div>
  );
}
