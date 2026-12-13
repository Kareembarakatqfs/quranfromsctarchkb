import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ROUND_SECONDS, randomQuestion, type Question } from "@/lib/letterRush";
import { useLanguage } from "@/components/LanguageProvider";

const BEST_KEY = "letter-rush-best";
// Storage can be blocked: the game still works without it.
function readBest(): number {
  try {
    const n = Number(window.localStorage.getItem(BEST_KEY));
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch { return 0; }
}
function saveBest(n: number) {
  try { window.localStorage.setItem(BEST_KEY, String(n)); }
  catch { /* storage unavailable */ }
}
type Phase = "ready" | "playing" | "done";
export function LetterRush() {
  const { t } = useLanguage();
  const [phase, setPhase] = useState<Phase>("ready");
  const [timeLeft, setTimeLeft] = useState<number>(ROUND_SECONDS);
  const [question, setQuestion] = useState<Question | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<"right" | "wrong" | null>(null);
  const nextTimer = useRef<number | null>(null);
  useEffect(() => { setBest(readBest()); }, []);
  useEffect(() => () => {
    if (nextTimer.current !== null) window.clearTimeout(nextTimer.current);
  }, []);
  useEffect(() => {
    if (phase !== "playing") return;
    const id = window.setInterval(() => setTimeLeft((t) => Math.max(0, t - 1)), 1000);
    return () => window.clearInterval(id);
  }, [phase]);
  useEffect(() => {
    if (phase === "playing" && timeLeft <= 0) {
      if (nextTimer.current !== null) window.clearTimeout(nextTimer.current);
      setPhase("done");
    }
  }, [phase, timeLeft]);
  useEffect(() => { setBestStreak((b) => Math.max(b, streak)); }, [streak]);
  useEffect(() => {
    if (phase === "done" && score > best) { setBest(score); saveBest(score); }
  }, [phase, score, best]);
  useEffect(() => {
    if (phase !== "playing") return;
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= 4) choose(n - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // Re-bind to the current question and feedback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, question, feedback, timeLeft]);
  function start() {
    if (nextTimer.current !== null) window.clearTimeout(nextTimer.current);
    setScore(0); setStreak(0); setBestStreak(0); setTimeLeft(ROUND_SECONDS);
    setPicked(null); setFeedback(null); setQuestion(randomQuestion()); setPhase("playing");
  }
  function choose(i: number) {
    if (phase !== "playing" || timeLeft <= 0 || !question || feedback) return;
    const right = i === question.answerIndex;
    setPicked(i); setFeedback(right ? "right" : "wrong");
    if (right) { setScore((s) => s + 1); setStreak((s) => s + 1); }
    else { setStreak(0); }
    nextTimer.current = window.setTimeout(() => {
      setPicked(null); setFeedback(null); setQuestion(randomQuestion());
    }, right ? 350 : 900);
  }
  if (phase === "ready") return (
    <section aria-labelledby="lr-title" className="mx-auto max-w-xl rounded-2xl bg-cream p-6 text-center text-brown shadow-soft">
      <h1 id="lr-title" className="text-3xl font-bold text-primary">{t("Letter Rush")}</h1>
      <p className="mt-3">{t("Pick the right letter as many times as you can in {seconds} seconds.", { seconds: ROUND_SECONDS })}</p>
      <p className="mt-2 text-sm">{t("Best score on this device: {score}", { score: best })}</p>
      <Button type="button" size="lg" onClick={start} className="mt-6 text-lg focus-visible:ring-4 focus-visible:ring-gold">{t("Start")}</Button>
    </section>
  );
  if (phase === "done") return (
    <section aria-labelledby="lr-done" className="mx-auto max-w-xl rounded-2xl bg-cream p-6 text-center text-brown shadow-soft">
      <h1 id="lr-done" className="text-3xl font-bold text-primary">{t("Time is up")}</h1>
      <p className="mt-4 text-xl">{t("Score: {score}", { score })}</p>
      <p className="mt-1">{t("Longest streak: {streak}", { streak: bestStreak })}</p>
      <p className="mt-1 text-sm">{t("Best score on this device: {score}", { score: best })}</p>
      <Button type="button" size="lg" onClick={start} className="mt-6 text-lg focus-visible:ring-4 focus-visible:ring-gold">{t("Play again")}</Button>
    </section>
  );
  return (
    <section aria-label={t("Letter Rush round")} className="mx-auto max-w-xl rounded-2xl bg-cream p-6 text-brown shadow-soft">
      <div className="flex justify-between text-sm font-semibold">
        <span aria-live="polite">{t("Time: {seconds}s", { seconds: timeLeft })}</span><span>{t("Score: {score}", { score })}</span><span>{t("Streak: {streak}", { streak })}</span>
      </div>
      {question && <>
        <p className="mt-6 text-center text-lg font-semibold">{t(question.prompt)}</p>
        {question.show ? <p lang="ar" dir="rtl" className="arabic my-4 text-center text-7xl text-brick">{question.show}</p> : <div className="my-4 h-24" aria-hidden="true" />}
        <div className="grid grid-cols-2 gap-3">
          {question.options.map((letter, i) => {
            const showRight = feedback !== null && question.answerIndex === i;
            const showWrong = feedback === "wrong" && picked === i;
            return <Button key={`${question.prompt}-${i}`} type="button" variant="outline" lang="ar" dir="rtl" aria-label={t("Option {n}", { n: i + 1 })} onClick={() => choose(i)} disabled={feedback !== null}
              className={[
                "arabic h-24 rounded-xl border-2 py-4 text-4xl transition-colors duration-200 focus-visible:ring-4 focus-visible:ring-gold disabled:opacity-100",
                showRight ? "border-success bg-success/10 hover:bg-success/10" : showWrong ? "border-brick bg-brick/10 hover:bg-brick/10" : "border-gold/60 bg-card hover:bg-accent",
              ].join(" ")}>{letter}</Button>;
          })}
        </div>
        <p className="mt-4 min-h-6 text-center font-semibold" role="status">
          {feedback === "right" && t("Correct.")}
          {feedback === "wrong" && <>{t("Not quite. Answer:")} <span lang="ar" dir="rtl" className="arabic">{question.answer}</span></>}
        </p>
      </>}
    </section>
  );
}