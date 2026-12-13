import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Lightbulb, Maximize, Mic, Minimize, RotateCcw, Smartphone, Square } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/LanguageProvider";
import { ArabicListenButton } from "@/components/ArabicListenButton";
import { supabase } from "@/integrations/supabase/client";
import { isVerdict, MAX_RECORDING_BYTES, MAX_RECORDING_SECONDS } from "@/lib/pronunciation";
import {
  ARABIC_ALPHABET, LAYOUTS, cellSlot, circleToPct, correctIndex, parseMarked, quizIndexes, rectToPct, score,
  type Box, type CellBlock, type Deck, type Slide,
} from "@/lib/slideDeck";

// Assets live in src/assets/lesson/ (raw files or .asset.json pointers). Missing ones are simply skipped.
const rawFiles = import.meta.glob("/src/assets/lesson/*.{jpg,jpeg,png,webp}", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
const pointers = import.meta.glob("/src/assets/lesson/*.asset.json", { eager: true, import: "default" }) as Record<string, { url: string }>;
const ASSETS: Record<string, string> = {};
for (const [p, u] of Object.entries(rawFiles)) ASSETS[p.split("/").pop()!.replace(/\.[^.]+$/, "")] = u;
for (const [p, j] of Object.entries(pointers)) ASSETS[p.split("/").pop()!.replace(/\.asset\.json$/, "").replace(/\.[^.]+$/, "")] = j.url;
export const lessonAsset = (name: string): string | undefined => ASSETS[name];

const pos = (b: Box): CSSProperties => ({ position: "absolute", left: `${b.left}%`, top: `${b.top}%`, width: `${b.width}%`, height: `${b.height}%` });

function Marked({ s }: { s: string }) {
  return <>{parseMarked(s).map((p, i) => (p.red ? <span key={i} className="text-brick">{p.text}</span> : <span key={i}>{p.text}</span>))}</>;
}
function Ar({ s, className, style }: { s: string; className?: string; style?: CSSProperties }) {
  return <span lang="ar" dir="rtl" className={cn("arabic leading-tight", className)} style={style}><Marked s={s} /></span>;
}

/** Surah name + ayah number in a double-ringed oval, bottom-left of a cell. */
function AyahRef({ surah, ayah }: { surah: string; ayah: string }) {
  return (
    <span lang="ar" dir="rtl" aria-label={`${surah} ${ayah}`}
      className="arabic absolute bottom-[0.35cqw] left-[0.6cqw] inline-flex items-center gap-[0.35cqw] rounded-full bg-card/90 px-[0.4cqw] leading-none text-foreground" style={{ fontSize: "1.15cqw" }}>
      <span>{surah}</span>
      <span className="inline-flex min-w-[1.9cqw] items-center justify-center rounded-full border-foreground px-[0.35cqw] py-[0.1cqw]" style={{ borderStyle: "double", borderWidth: "0.28cqw" }}>{ayah}</span>
    </span>
  );
}

function Block({ c }: { c: CellBlock }) {
  const center = "flex h-full w-full flex-col items-center justify-center gap-[0.6cqw] p-[0.8cqw] text-center text-brown";
  switch (c.type) {
    case "big": return <div className={center}><Ar s={c.ar} style={{ fontSize: "6.5cqw" }} /></div>;
    case "letter": return <div className={center}><Ar s={c.ar} style={{ fontSize: "9cqw" }} /></div>;
    case "word": return c.ref ? (
      <div className="relative h-full w-full text-brown">
        <div className="flex h-full w-full items-center justify-center px-[0.8cqw] pb-[1.9cqw] pt-[0.3cqw] text-center"><Ar s={c.ar} style={{ fontSize: "3.6cqw" }} /></div>
        <AyahRef surah={c.ref.surah} ayah={c.ref.ayah} />
      </div>
    ) : <div className={center}><Ar s={c.ar} style={{ fontSize: "4.6cqw" }} /></div>;
    case "phrase": return <div className={center}><Ar s={c.ar} className="whitespace-nowrap" style={{ fontSize: "4cqw" }} /></div>;
    case "head": return <div className={center}><Ar s={c.ar} className="font-bold text-teal" style={{ fontSize: "4.4cqw" }} /></div>;
    case "line": return <div className={center}><p dir="auto" className="font-sans font-semibold" style={{ fontSize: "2.4cqw" }}>{c.p}</p></div>;
    case "demo": return (
      <div className={center}>
        <Ar s={c.ar} style={{ fontSize: "7cqw" }} />
        {c.p && <p dir="auto" className="font-sans font-semibold" style={{ fontSize: "1.9cqw" }}>{c.p}</p>}
      </div>
    );
    case "cols": return (
      <div className="grid h-full w-full grid-cols-3 gap-[0.6cqw] p-[0.6cqw] text-center text-brown">
        {c.items.slice(0, 3).map((it, i) => (
          <div key={i} className="flex flex-col items-center justify-center gap-[0.3cqw]">
            {/[\u0600-\u06FF]/.test(it.h) ? <Ar s={it.h} className="font-bold text-teal" style={{ fontSize: "2.6cqw" }} /> : <p dir="auto" className="font-sans font-bold text-teal" style={{ fontSize: "1.6cqw", lineHeight: 1.2 }}>{it.h}</p>}
            {it.ar && <Ar s={it.ar} style={{ fontSize: "2.4cqw" }} />}
            {it.p && <p dir="auto" className="font-sans" style={{ fontSize: "1.3cqw", lineHeight: 1.2 }}>{it.p}</p>}
          </div>
        ))}
      </div>
    );
  }
}

const optText = (o: { label: string; ar?: string }) => (o.ar ? `${o.ar} ${o.label}` : o.label);

// Collect Arabic content from the current slide, keeping its displayed order.
function slideArabicText(slide: Slide): string {
  const parts: string[] = [];
  if (slide.banner?.ar) parts.push(slide.banner.title);
  if (slide.quiz) {
    if (slide.quiz.show) parts.push(slide.quiz.show);
    slide.quiz.options.forEach((option) => {
      if (option.ar) parts.push(option.ar);
    });
  }
  for (const cell of slide.cells ?? []) {
    if ("ar" in cell && cell.ar) parts.push(cell.ar);
    if (cell.type === "cols") {
      for (const item of cell.items) {
        if (item.ar) parts.push(item.ar);
        if (/[\u0600-\u06FF]/.test(item.h)) parts.push(item.h);
      }
    }
  }
  return parts.join("، ");
}

export function LessonPlayer({ deck, lessonId, extraControls }: { deck: Deck; lessonId?: string; extraControls?: ReactNode }) {
  const { t } = useLanguage();
  const [i, setI] = useState(0);
  const [dir, setDir] = useState(1);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [fs, setFs] = useState(false); // native fullscreen
  const [overlay, setOverlay] = useState(false); // fallback (e.g. iPhone)
  const [step, setStep] = useState(0); // click-to-reveal progress within the current slide
  const wrap = useRef<HTMLDivElement>(null);
  const touch = useRef<number | null>(null);
  const n = deck.slides.length;
  const slide = deck.slides[i];
  const isBuildSlide = !slide.quiz && !slide.results && !slide.interactive;
  // Auto-assign sequential reveal steps when the deck author did not set any `reveal` numbers.
  // This makes every content slide support tap-to-reveal like Google Slides / Canva by default.
  const cells = slide.cells ?? [];
  const hasExplicitReveals = cells.some((c) => c.reveal !== undefined && c.reveal > 0);
  const maxReveal = !isBuildSlide
    ? 0
    : hasExplicitReveals
      ? cells.reduce((m, c) => Math.max(m, c.reveal ?? 0), 0)
      : cells.length; // one step per cell

  useEffect(() => setStep(0), [i]);

  const go = useCallback((to: number) => {
    const t = Math.max(0, Math.min(n - 1, to));
    setI((cur) => { setDir(t >= cur ? 1 : -1); return t; });
  }, [n]);

  // Advance a click-to-reveal step first, like Google Slides/Canva builds; only
  // moves to the next slide once this one's reveals are all shown.
  const advance = useCallback(() => {
    setStep((s) => { if (s < maxReveal) return s + 1; go(i + 1); return s; });
  }, [go, i, maxReveal]);
  const retreat = useCallback(() => {
    setStep((s) => { if (s > 0) return s - 1; go(i - 1); return s; });
  }, [go, i]);

  useEffect(() => {
    const h = () => setFs(document.fullscreenElement === wrap.current);
    document.addEventListener("fullscreenchange", h);
    return () => document.removeEventListener("fullscreenchange", h);
  }, []);
  useEffect(() => {
    if (!fs && !overlay) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") advance();
      else if (e.key === "ArrowLeft") retreat();
      else if (e.key === "Escape" && overlay) setOverlay(false);
    };
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [fs, overlay, advance, retreat]);

  const toggleFs = async () => {
    if (overlay) return setOverlay(false);
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (wrap.current?.requestFullscreen) await wrap.current.requestFullscreen();
      else setOverlay(true);
    } catch { setOverlay(true); }
  };

  const big = fs || overlay;
  const atStart = i === 0 && step <= 0;
  const atEnd = i === n - 1 && step >= maxReveal;

  return (
    <div
      ref={wrap}
      tabIndex={0}
      aria-label={t("{title} slides", { title: deck.title ?? t("Lesson") })}
      aria-roledescription={t("Slide player")}
      onKeyDown={(e) => {
        if (big) return; // handled by document listener
        if (e.key === "ArrowRight") { e.preventDefault(); advance(); }
        if (e.key === "ArrowLeft") { e.preventDefault(); retreat(); }
      }}
      className={cn(
        "mt-4 rounded-xl focus-visible:outline-2 focus-visible:outline-ring",
        big && "flex flex-col items-center justify-center bg-background p-3",
        overlay && "fixed inset-0 z-50",
      )}
    >
      <div className={cn("w-full", big && "max-w-[calc((100vh-6rem)*16/9)]")}>
        <div
          dir="ltr" className={cn("lesson-stage relative aspect-video w-full overflow-hidden rounded-xl border border-gold/40 bg-cream shadow-soft", isBuildSlide && "cursor-pointer")}
          style={{ containerType: "inline-size" }}
          onClick={(e) => {
            // Click-to-reveal (Google Slides/Canva style), only on plain content
            // slides and only when the click isn't on an interactive control.
            if (!isBuildSlide) return;
            if ((e.target as HTMLElement).closest("button, a, input, [role=\"button\"]")) return;
            advance();
          }}
          onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
          onTouchEnd={(e) => {
            if (touch.current === null) return;
            const dx = e.changedTouches[0].clientX - touch.current;
            touch.current = null;
            if (Math.abs(dx) > 40) (dx < 0 ? advance() : retreat());
          }}
        >
          <div key={i} className={cn("absolute inset-0", dir > 0 ? "animate-in fade-in slide-in-from-right-4" : "animate-in fade-in slide-in-from-left-4", "duration-500")}>
            <SlideView slide={slide} index={i} total={n} deck={deck} answers={answers} lessonId={lessonId ?? ""} step={step}
              onAnswer={(opt) => setAnswers((a) => (a[i] !== undefined ? a : { ...a, [i]: opt }))}
              onRetry={() => { setAnswers({}); const q = quizIndexes(deck)[0]; go(q ?? 0); }} />
          </div>
          {isBuildSlide && step < maxReveal && (
            <span aria-hidden className="pointer-events-none absolute bottom-[1.2cqw] right-[1.2cqw] animate-pulse rounded-full bg-foreground/80 px-[1cqw] py-[0.5cqw] font-sans text-[1.3cqw] font-semibold text-background">
              {t("Click to reveal")}
            </span>
          )}
        </div>

        <div className="mt-3 flex gap-1" role="group" aria-label={t("Jump to slide")}>
          {deck.slides.map((_, k) => (
            <button key={k} type="button" onClick={() => go(k)} aria-label={t("Go to slide {n}", { n: k + 1 })} aria-current={k === i ? "step" : undefined}
              className={cn("h-2 flex-1 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-ring", k === i ? "bg-teal" : k < i ? "bg-gold" : "bg-gold-soft/60")} />
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 font-sans">
          <button type="button" onClick={retreat} disabled={atStart}
            className="inline-flex items-center gap-1 rounded-full border border-gold/60 bg-card px-4 py-2 text-sm font-semibold text-brown hover:bg-accent disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-ring">
            <ChevronLeft className="size-4" /> {t("Previous")}
          </button>
          <span className="text-sm text-muted-foreground" aria-live="polite">{t("Slide {n} of {total}", { n: i + 1, total: n })}</span>
          <div className="flex flex-wrap items-center gap-2">
            <ArabicListenButton text={slideArabicText(slide)} />
            {extraControls}
            <button type="button" onClick={toggleFs} aria-label={big ? t("Exit fullscreen") : t("View slides fullscreen")}
              className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-sm font-semibold text-primary hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring">
              {big ? <Minimize className="size-4" /> : <Maximize className="size-4" />}
            </button>
            <button type="button" onClick={advance} disabled={atEnd}
              className="inline-flex items-center gap-1 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-ring">
              {t("Next")} <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
        <p className="mt-2 hidden items-center justify-center gap-1 text-xs text-muted-foreground portrait:max-sm:flex">
          <Smartphone className="size-3 rotate-90" /> {t("Turn your phone sideways for bigger slides.")}
        </p>
      </div>
    </div>
  );
}

function SlideView({ slide, index, total, deck, answers, lessonId, step = Infinity, onAnswer, onRetry }: {
  slide: Slide; index: number; total: number; deck: Deck; answers: Record<number, number>; lessonId: string; step?: number;
  onAnswer: (opt: number) => void; onRetry: () => void;
}) {
  const { t } = useLanguage();
  const L = LAYOUTS[slide.layout];
  const bg = lessonAsset(L.bg);
  const logo = lessonAsset("logo-quran");
  const cal = lessonAsset("calligraphy");
  const qr = lessonAsset("qr");
  const wm = lessonAsset("wm-pattern");
  const cells = L.cells.map((r) => rectToPct(r, L.w, L.h));
  const slideWord = t("Slide {n} of {total}", { n: index + 1, total });
  const label = slide.banner?.title ? `${slideWord}: ${slide.banner.title}` : slideWord;

  let body: ReactNode = null;
  if (slide.quiz) body = <QuizBody slide={slide} chosen={answers[index]} onAnswer={onAnswer} top={cells[0]} bottom={cells[1]} />;
  else if (slide.results) body = <ResultsBody deck={deck} answers={answers} onRetry={onRetry} top={cells[0]} bottom={cells[1]} />;
  else if (slide.interactive?.kind === "alphabet-overview") body = <AlphabetOverviewBody slide={slide} top={cells[0]} bottom={cells[1]} />;
  else if (slide.interactive?.kind === "tap-identify") body = <TapIdentifyBody key={index} slide={slide} top={cells[0]} bottom={cells[1]} />;
  else if (slide.interactive?.kind === "read-aloud-quiz") body = <ReadAloudQuizBody key={index} slide={slide} lessonId={lessonId} top={cells[0]} bottom={cells[1]} />;
  else if (slide.interactive?.kind === "recite-order") body = <ReciteOrderBody key={index} slide={slide} lessonId={lessonId} top={cells[0]} bottom={cells[1]} />;
  else {
    const cellList = slide.cells ?? [];
    const hasExplicit = cellList.some((c) => c.reveal !== undefined && c.reveal > 0);
    body = cellList.map((c, k) => {
      const slot = cellSlot(k, L.cols, slide.rtl);
      if (!cells[slot]) return null;
      // Effective reveal step: use explicit number if present, otherwise sequential (1, 2, 3...)
      const effectiveReveal = hasExplicit
        ? (c.reveal ?? 0)
        : (k + 1);
      if (effectiveReveal > 0 && step < effectiveReveal) return null; // not clicked to yet
      const shouldAnimate = effectiveReveal > 0;
      return (
        <div
          key={k}
          style={pos(cells[slot])}
          className={shouldAnimate ? "animate-in fade-in zoom-in-95 duration-300" : undefined}
        >
          <Block c={c} />
        </div>
      );
    });
  }

  return (
    <div role="group" aria-roledescription={t("Slide")} aria-label={label} className="absolute inset-0">
      {bg && <img src={bg} alt="" className="slide-art absolute inset-0 h-full w-full object-fill" />}
      {cells.map((box, k) => <div key={k} aria-hidden className="slide-tile absolute" style={pos(box)} />)}
      <div aria-hidden className="slide-tile absolute" style={pos(rectToPct(L.banner, L.w, L.h))} />
      {wm && <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.06]" style={{ backgroundImage: `url(${wm})`, backgroundSize: "12cqw" }} />}
      {logo && <img src={logo} alt="" style={pos(circleToPct(L.left, L.w, L.h))} className="slide-medallion object-contain" />}
      {cal && <img src={cal} alt="" style={pos(circleToPct(L.right, L.w, L.h))} className="slide-medallion object-contain" />}
      {slide.banner && (
        <div style={pos(rectToPct(L.banner, L.w, L.h))} className="flex flex-col items-center justify-center text-center text-brown">
          {slide.banner.ar ? <Ar s={slide.banner.title} className="font-bold" style={{ fontSize: "4.2cqw" }} />
            : <p dir="auto" className="font-display font-bold" style={{ fontSize: "3.2cqw" }}>{slide.banner.title}</p>}
          {slide.banner.sub && <p dir="auto" className="font-sans text-teal" style={{ fontSize: "1.5cqw" }}>{slide.banner.sub}</p>}
        </div>
      )}
      {body}
      {qr && (
        <div className="slide-qr absolute rounded-[0.8cqw] bg-card p-[0.5cqw] shadow-soft" style={{ right: "1.5%", bottom: "2.5%", width: "8%" }}>
          <img src={qr} alt={t("QR code")} className="block w-full" />
        </div>
      )}
    </div>
  );
}

function QuizBody({ slide, chosen, onAnswer, top, bottom }: { slide: Slide; chosen?: number; onAnswer: (n: number) => void; top: Box; bottom: Box }) {
  const { t } = useLanguage();
  const q = slide.quiz!;
  const right = correctIndex(q);
  const locked = chosen !== undefined;
  return (
    <>
      <div style={pos(top)} className="flex items-center gap-[2cqw] px-[3cqw] text-brown">
        <div className="flex-1">
          <p dir="auto" className="font-sans font-semibold" style={{ fontSize: "2.4cqw" }}>{q.prompt}</p>
          {locked && (
            <p role="status" className={cn("mt-[0.6cqw] font-sans font-bold", chosen === right ? "text-success" : "text-destructive")} style={{ fontSize: "1.9cqw" }}>
              {chosen === right ? t("Correct.") : <>{t("Not quite. Answer:")}{q.options[right].ar ? <Ar s={q.options[right].ar!} /> : null} {q.options[right].label}</>}
            </p>
          )}
        </div>
        {q.show && (q.listen
          ? <ArabicListenButton text={q.show} className="text-[1.7cqw] gap-[0.6cqw] rounded-full px-[2cqw] py-[1.2cqw] h-auto [&_svg]:size-[2.2cqw] [&_svg]:shrink-0" />
          : <Ar s={q.show} style={{ fontSize: q.showWord ? "6cqw" : "9cqw" }} />)}
      </div>
      <div style={pos(bottom)} className="grid grid-cols-2 gap-[1.2cqw] p-[1.5cqw]">
        {q.options.map((o, k) => (
          <button key={k} type="button" disabled={locked} onClick={() => onAnswer(k)}
            className={cn(
              "flex items-center justify-center gap-[1cqw] rounded-[1cqw] border-2 bg-card/90 font-sans font-semibold text-brown transition-colors focus-visible:outline-2 focus-visible:outline-ring",
              !locked && "border-gold/60 hover:bg-accent",
              locked && k === right && "border-success bg-success/15 text-success",
              locked && k === chosen && k !== right && "border-destructive bg-destructive/10 text-destructive",
              locked && k !== right && k !== chosen && "border-gold/30 opacity-60",
            )}
            style={{ fontSize: "2.1cqw" }}>
            {o.ar && <Ar s={o.ar} style={{ fontSize: "3cqw" }} />} {o.label}
          </button>
        ))}
      </div>
    </>
  );
}

function ResultsBody({ deck, answers, onRetry, top, bottom }: { deck: Deck; answers: Record<number, number>; onRetry: () => void; top: Box; bottom: Box }) {
  const { t } = useLanguage();
  const s = score(deck, answers);
  const qs = quizIndexes(deck);
  return (
    <>
      <div style={pos(top)} className="flex items-center justify-center gap-[3cqw] text-brown">
        <div className="text-center">
          <p className="font-sans font-bold text-teal" style={{ fontSize: "5.5cqw" }}>{s.correct} / {s.total}</p>
          {s.perfect && <p className="font-display font-bold text-gold" style={{ fontSize: "2.6cqw" }}>{t("Well done")}</p>}
        </div>
        <button type="button" onClick={onRetry}
          className="inline-flex items-center gap-[0.6cqw] rounded-full bg-primary px-[2cqw] py-[1cqw] font-sans font-semibold text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-ring"
          style={{ fontSize: "1.9cqw" }}>
          <RotateCcw style={{ width: "2cqw", height: "2cqw" }} /> {t("Try again")}
        </button>
      </div>
      <ul style={pos(bottom)} className="grid grid-cols-2 gap-[1cqw] p-[1.5cqw] font-sans text-brown">
        {qs.slice(0, 4).map((si, k) => {
          const q = deck.slides[si].quiz!;
          const a = answers[si];
          const ok = a === correctIndex(q);
          return (
            <li key={si} className={cn("flex flex-col justify-center rounded-[1cqw] border-2 bg-card/90 px-[1.2cqw]", ok ? "border-success" : "border-destructive/60")} style={{ fontSize: "1.5cqw" }}>
              <span className="font-semibold">{k + 1}. {q.prompt} {q.show && <Ar s={q.show} style={{ fontSize: "2.2cqw" }} />}</span>
              <span className={ok ? "text-success" : "text-destructive"}>
                {a === undefined ? t("Not answered") : ok ? t("Correct: {answer}", { answer: optText(q.options[a]) }) : t("You: {answer} · Answer: {correct}", { answer: optText(q.options[a]), correct: optText(q.options[correctIndex(q)]) })}
              </span>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** Records up to `seconds` of audio and posts it to /api/pronounce, grading against `target`. */
function useSpeechCheck(lessonId: string, seconds: number) {
  const { t } = useLanguage();
  const [state, setState] = useState<"idle" | "recording" | "checking">("idle");
  const [err, setErr] = useState<string | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); rec.current?.stream.getTracks().forEach((tr) => tr.stop()); }, []);

  const check = useCallback(async (target: string, audio: Blob): Promise<"match" | "mismatch" | "nothing" | null> => {
    if (audio.size > MAX_RECORDING_BYTES) { setErr(t("That recording was too long. Please try a shorter one.")); return null; }
    setState("checking");
    try {
      const { data: s } = await supabase.auth.getSession();
      const fd = new FormData();
      fd.append("audio", audio); fd.append("lessonId", lessonId); fd.append("target", target);
      const res = await fetch("/api/pronounce", { method: "POST", headers: { Authorization: `Bearer ${s.session?.access_token ?? ""}` }, body: fd });
      if (!res.ok) throw new Error(t("We couldn't check your recording. Please try again."));
      const body = (await res.json()) as { verdict?: unknown };
      if (!isVerdict(body.verdict)) throw new Error(t("We couldn't check your recording. Please try again."));
      return body.verdict;
    } catch (e) {
      setErr(e instanceof Error ? e.message : t("We couldn't check your recording. Please try again."));
      return null;
    } finally {
      setState("idle");
    }
  }, [lessonId, t]);

  const start = useCallback((target: string, onResult: (v: "match" | "mismatch" | "nothing" | null) => void) => {
    setErr(null);
    void (async () => {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch {
        setErr(t("We couldn't use your microphone. Please allow microphone access and try again."));
        return;
      }
      const chunks: Blob[] = [];
      const r = new MediaRecorder(stream);
      rec.current = r;
      r.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      r.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        if (timer.current) clearTimeout(timer.current);
        void check(target, new Blob(chunks, { type: r.mimeType || "audio/webm" })).then(onResult);
      };
      r.start();
      setState("recording");
      timer.current = setTimeout(() => { if (r.state === "recording") r.stop(); }, seconds * 1000);
    })();
  }, [check, seconds, t]);

  const stop = useCallback(() => rec.current?.stop(), []);

  return { state, err, start, stop };
}

function RecordButton({ state, onStart, onStop, label }: { state: "idle" | "recording" | "checking"; onStart: () => void; onStop: () => void; label: string }) {
  const { t } = useLanguage();
  return state === "recording" ? (
    <button type="button" onClick={onStop}
      className="inline-flex items-center gap-[0.6cqw] rounded-full bg-destructive px-[1.6cqw] py-[0.8cqw] font-sans font-semibold text-destructive-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-ring"
      style={{ fontSize: "1.7cqw" }}>
      <Square style={{ width: "1.6cqw", height: "1.6cqw" }} /> {t("Stop")}
    </button>
  ) : (
    <button type="button" disabled={state === "checking"} onClick={onStart}
      className="inline-flex items-center gap-[0.6cqw] rounded-full bg-primary px-[1.6cqw] py-[0.8cqw] font-sans font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ring"
      style={{ fontSize: "1.7cqw" }}>
      <Mic style={{ width: "1.6cqw", height: "1.6cqw" }} /> {state === "checking" ? t("Checking…") : label}
    </button>
  );
}

/** Shows the alphabet with this lesson's target letters circled, for recognition before the quiz. */
function AlphabetOverviewBody({ slide, top, bottom }: { slide: Slide; top: Box; bottom: Box }) {
  const { t } = useLanguage();
  const targets = new Set(slide.interactive!.targets);
  return (
    <>
      <div style={pos(top)} className="flex items-center justify-center px-[2cqw] text-center text-brown">
        <p dir="auto" className="font-sans font-semibold" style={{ fontSize: "2.2cqw" }}>
          {t("The circled letters are this lesson's letters. Look at each one before moving on.")}
        </p>
      </div>
      <div style={pos(bottom)} className="grid grid-cols-7 content-center gap-[0.8cqw] p-[1.2cqw]">
        {ARABIC_ALPHABET.map((letter) => {
          const on = targets.has(letter);
          return (
            <div key={letter}
              className={cn(
                "flex items-center justify-center rounded-full border-[0.25cqw]",
                on ? "border-teal bg-teal/10 text-teal" : "border-transparent text-brown/60",
              )}
              style={{ aspectRatio: "1" }}>
              <Ar s={letter} className={on ? "font-bold" : undefined} style={{ fontSize: "2.6cqw" }} />
            </div>
          );
        })}
      </div>
    </>
  );
}

/** The student taps each target letter among the full alphabet grid. A correct tap turns
 * it green and locks it in; a wrong tap flashes red for a moment, then resets. */
function TapIdentifyBody({ slide, top, bottom }: { slide: Slide; top: Box; bottom: Box }) {
  const { t } = useLanguage();
  const targets = slide.interactive!.targets;
  const [found, setFound] = useState<Record<string, boolean>>({});
  const [wrong, setWrong] = useState<string | null>(null);
  const wrongTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (wrongTimer.current) clearTimeout(wrongTimer.current); }, []);

  const nFound = targets.filter((x) => found[x]).length;
  const allFound = nFound === targets.length;

  function tap(letter: string) {
    if (allFound) return;
    if (targets.includes(letter)) {
      setFound((f) => (f[letter] ? f : { ...f, [letter]: true }));
      setWrong(null);
    } else {
      setWrong(letter);
      if (wrongTimer.current) clearTimeout(wrongTimer.current);
      wrongTimer.current = setTimeout(() => setWrong((w) => (w === letter ? null : w)), 500);
    }
  }

  return (
    <>
      <div style={pos(top)} className="flex items-center justify-center px-[2cqw] text-center text-brown">
        <p dir="auto" className="font-sans font-semibold" style={{ fontSize: "2.2cqw" }}>
          {allFound ? t("Well done — you found every letter.") : t("Tap this lesson's letters among the full alphabet.")}
        </p>
      </div>
      <div style={pos(bottom)} className="grid grid-cols-7 content-center gap-[0.8cqw] p-[1.2cqw]">
        {ARABIC_ALPHABET.map((letter) => {
          const isTarget = targets.includes(letter);
          const isFound = isTarget && found[letter];
          const isWrong = wrong === letter;
          return (
            <button key={letter} type="button" onClick={() => tap(letter)} disabled={allFound}
              aria-pressed={isFound}
              className={cn(
                "flex items-center justify-center rounded-full border-[0.25cqw] transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                isFound ? "border-success bg-success/15 text-success"
                  : isWrong ? "border-destructive bg-destructive/15 text-destructive"
                  : "border-gold/30 text-brown/70 hover:bg-accent",
              )}
              style={{ aspectRatio: "1" }}>
              <Ar s={letter} className={isFound ? "font-bold" : undefined} style={{ fontSize: "2.6cqw" }} />
            </button>
          );
        })}
      </div>
    </>
  );
}

/** The student says each target letter aloud; a correct, speech-graded attempt circles it.
 * A limited number of clues (an audio hint) are available: one for every three letters. */
function ReadAloudQuizBody({ slide, lessonId, top, bottom }: { slide: Slide; lessonId: string; top: Box; bottom: Box }) {
  const { t } = useLanguage();
  const targets = slide.interactive!.targets;
  const clueBudget = Math.max(1, Math.floor(targets.length / 3));
  const [done, setDone] = useState<Record<number, boolean>>({});
  const [active, setActive] = useState(0);
  const [cluesUsed, setCluesUsed] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const { state, err, start, stop } = useSpeechCheck(lessonId, MAX_RECORDING_SECONDS);

  const allDone = targets.length > 0 && targets.every((_, idx) => done[idx]);

  function attempt() {
    setMsg(null);
    start(targets[active], (verdict) => {
      if (verdict === "match") {
        setMsg(t("Correct!"));
        setDone((d) => {
          const next = { ...d, [active]: true };
          const nextIdx = targets.findIndex((_, idx) => !next[idx]);
          if (nextIdx >= 0) setActive(nextIdx);
          return next;
        });
      } else if (verdict === "nothing") {
        setMsg(t("We didn't hear anything. Try again."));
      } else {
        setMsg(t("Not quite — try again."));
      }
    });
  }

  function playClue() {
    if (cluesUsed >= clueBudget) return;
    setCluesUsed((c) => c + 1);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const synth = window.speechSynthesis;
      synth.cancel();
      const u = new SpeechSynthesisUtterance(targets[active]);
      u.lang = "ar-SA";
      u.rate = 0.78;
      const voice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith("ar"));
      if (voice) u.voice = voice;
      synth.speak(u);
    }
  }

  return (
    <>
      <div style={pos(top)} className="flex items-center gap-[2cqw] px-[2.5cqw] text-brown">
        <div className="flex-1">
          <p dir="auto" className="font-sans font-semibold" style={{ fontSize: "1.9cqw" }}>
            {allDone ? t("Well done — you read every letter.") : t("Read this letter aloud:")}
          </p>
          {!allDone && (
            <div className="mt-[0.8cqw] flex flex-wrap items-center gap-[1cqw]">
              <RecordButton state={state} onStart={attempt} onStop={stop} label={t("Record")} />
              <button type="button" onClick={playClue} disabled={cluesUsed >= clueBudget || state !== "idle"}
                className="inline-flex items-center gap-[0.5cqw] rounded-full border-2 border-gold/60 bg-card/90 px-[1.4cqw] py-[0.7cqw] font-sans font-semibold text-brown hover:bg-accent disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-ring"
                style={{ fontSize: "1.5cqw" }}>
                <Lightbulb style={{ width: "1.4cqw", height: "1.4cqw" }} /> {t("Clue ({left} left)", { left: clueBudget - cluesUsed })}
              </button>
            </div>
          )}
          {msg && <p role="status" className="mt-[0.6cqw] font-sans font-bold text-teal" style={{ fontSize: "1.7cqw" }}>{msg}</p>}
          {err && <p role="alert" className="mt-[0.6cqw] font-sans font-bold text-destructive" style={{ fontSize: "1.5cqw" }}>{err}</p>}
        </div>
        {!allDone && <Ar s={targets[active]} style={{ fontSize: "8cqw" }} />}
      </div>
      <div style={pos(bottom)} className="grid grid-cols-7 content-center gap-[0.8cqw] p-[1.2cqw]">
        {targets.map((letter, idx) => (
          <div key={idx}
            className={cn(
              "flex items-center justify-center rounded-full border-[0.25cqw]",
              done[idx] ? "border-success bg-success/15 text-success" : idx === active ? "border-teal border-dashed text-brown" : "border-gold/40 text-brown/70",
            )}
            style={{ aspectRatio: "1" }}>
            <Ar s={letter} className={done[idx] ? "font-bold" : undefined} style={{ fontSize: "2.6cqw" }} />
          </div>
        ))}
      </div>
    </>
  );
}

/** Closing slide: the student recites every target letter, in order, from memory, in one recording. */
function ReciteOrderBody({ slide, lessonId, top, bottom }: { slide: Slide; lessonId: string; top: Box; bottom: Box }) {
  const { t } = useLanguage();
  const targets = slide.interactive!.targets;
  const sequence = targets.join(" ");
  const seconds = Math.max(MAX_RECORDING_SECONDS, 3 + Math.ceil(targets.length * 1.6));
  const [result, setResult] = useState<"match" | "mismatch" | "nothing" | null>(null);
  const { state, err, start, stop } = useSpeechCheck(lessonId, seconds);

  function attempt() {
    setResult(null);
    start(sequence, setResult);
  }

  return (
    <>
      <div style={pos(top)} className="flex flex-col items-center justify-center gap-[0.8cqw] px-[2.5cqw] text-center text-brown">
        <p dir="auto" className="font-sans font-semibold" style={{ fontSize: "2cqw" }}>
          {t("Now recite all of this lesson's letters in order, from memory.")}
        </p>
        <RecordButton state={state} onStart={attempt} onStop={stop} label={t("Record")} />
        {result === "match" && <p role="status" className="font-sans font-bold text-success" style={{ fontSize: "1.9cqw" }}>{t("Well done!")}</p>}
        {result === "mismatch" && <p role="status" className="font-sans font-bold text-destructive" style={{ fontSize: "1.7cqw" }}>{t("Not quite in order — try again.")}</p>}
        {result === "nothing" && <p role="status" className="font-sans font-bold text-destructive" style={{ fontSize: "1.7cqw" }}>{t("We didn't hear anything. Try again.")}</p>}
        {err && <p role="alert" className="font-sans font-bold text-destructive" style={{ fontSize: "1.5cqw" }}>{err}</p>}
      </div>
      <div style={pos(bottom)} className="flex flex-wrap content-center items-center justify-center gap-[1cqw] p-[1.2cqw]">
        {targets.map((letter, idx) => <Ar key={idx} s={letter} className={result === "match" ? "text-success font-bold" : undefined} style={{ fontSize: "4cqw" }} />)}
      </div>
    </>
  );
}

/** Every slide rendered still (no answers), for PDF export. Each slide root has data-slide-export. */
export function StaticSlides({ deck, width }: { deck: Deck; width: number }) {
  return (
    <>
      {deck.slides.map((s, k) => (
        <div key={k} data-slide-export className="lesson-slide-theme relative overflow-hidden bg-cream" style={{ width, height: (width * 9) / 16, containerType: "inline-size" }}>
          <SlideView slide={s} index={k} total={deck.slides.length} deck={deck} answers={{}} lessonId="" onAnswer={() => {}} onRetry={() => {}} />
        </div>
      ))}
    </>
  );
}
