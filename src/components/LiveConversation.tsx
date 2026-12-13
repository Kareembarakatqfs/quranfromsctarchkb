import { useEffect, useRef, useState } from "react";
import { Mic, Square, Loader2, MessageCircleHeart } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/LanguageProvider";
import { MAX_QUESTION_BYTES, MAX_QUESTION_SECONDS, MAX_SPEECH_CHARS } from "@/lib/voiceQuestion";

type Turn = { role: "user" | "assistant"; content: string };
type Phase = "idle" | "listening" | "transcribing" | "thinking" | "speaking";

/**
 * A continuous, mostly-hands-free spoken conversation: record -> transcribe ->
 * ask -> speak the reply -> automatically start listening again. Tapping the
 * big button always does the one useful thing for whatever is happening right
 * now (stop recording and send, or interrupt the reply and start talking).
 *
 * This isn't the same as true overlapping, talk-over-each-other realtime voice
 * (that needs Lovable's own AI Live Voice feature, built through their agent) --
 * but it reuses the same proven speech endpoints as the rest of the site, loops
 * automatically, and lets the student interrupt the AI's voice at any time.
 */
export function LiveConversation() {
  const { t } = useLanguage();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [auto, setAuto] = useState(true); // keep listening again after each reply
  const [err, setErr] = useState<string | null>(null);
  const askCtrl = useRef<AbortController | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const recTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioEl = useRef<HTMLAudioElement | null>(null);
  const audioUrl = useRef<string | null>(null);
  const speechCtrl = useRef<AbortController | null>(null);
  const live = useRef(true);

  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
      if (recTimer.current) clearTimeout(recTimer.current);
      rec.current?.stream.getTracks().forEach((tr) => tr.stop());
      askCtrl.current?.abort();
      stopAudio();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function stopAudio() {
    speechCtrl.current?.abort(); speechCtrl.current = null;
    if (audioEl.current) { audioEl.current.pause(); audioEl.current.src = ""; audioEl.current = null; }
    if (audioUrl.current) { URL.revokeObjectURL(audioUrl.current); audioUrl.current = null; }
  }

  async function startListening() {
    if (phase === "listening" || phase === "transcribing") return;
    stopAudio();
    askCtrl.current?.abort();
    setErr(null);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setErr(t("We couldn't use your microphone. Please allow microphone access and try again."));
      setPhase("idle");
      return;
    }
    if (!live.current) { stream.getTracks().forEach((tr) => tr.stop()); return; }
    const chunks: Blob[] = [];
    const r = new MediaRecorder(stream);
    rec.current = r;
    r.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    r.onstop = () => {
      stream.getTracks().forEach((tr) => tr.stop());
      if (recTimer.current) clearTimeout(recTimer.current);
      if (!live.current) return;
      void sendSpeech(new Blob(chunks, { type: r.mimeType || "audio/webm" }));
    };
    r.start();
    setPhase("listening");
    recTimer.current = setTimeout(() => { if (r.state === "recording") r.stop(); }, MAX_QUESTION_SECONDS * 1000);
  }

  function stopListening() {
    rec.current?.stop();
  }

  async function sendSpeech(audio: Blob) {
    if (audio.size === 0) { setPhase("idle"); return; }
    if (audio.size > MAX_QUESTION_BYTES) { setErr(t("That recording was too long. Please try a shorter one.")); setPhase("idle"); return; }
    setPhase("transcribing");
    try {
      const { data: s } = await supabase.auth.getSession();
      const fd = new FormData();
      fd.append("audio", audio);
      const res = await fetch("/api/transcribe-question", {
        method: "POST",
        headers: { Authorization: `Bearer ${s.session?.access_token ?? ""}` },
        body: fd,
      });
      if (!res.ok) throw new Error(res.status === 429 ? t("Too many questions right now — please wait a moment.") : t("We couldn't hear that. Please try again."));
      const body = (await res.json()) as { text?: unknown };
      const text = typeof body.text === "string" ? body.text.trim() : "";
      if (!live.current) return;
      if (!text) { setErr(t("We couldn't hear that. Please try again.")); setPhase("idle"); return; }
      void ask(text);
    } catch (e) {
      if (!live.current) return;
      setErr(e instanceof Error ? e.message : t("We couldn't hear that. Please try again."));
      setPhase("idle");
    }
  }

  async function ask(text: string) {
    const history: Turn[] = [...turns, { role: "user", content: text }];
    setTurns([...history, { role: "assistant", content: "" }]);
    setPhase("thinking");
    const ctrl = new AbortController();
    askCtrl.current = ctrl;
    try {
      const { data: s } = await supabase.auth.getSession();
      const res = await fetch("/api/live-ask", {
        method: "POST", signal: ctrl.signal,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${s.session?.access_token ?? ""}` },
        body: JSON.stringify({ messages: history.slice(-20) }),
      });
      if (!res.ok || !res.body) throw new Error(res.status === 429 ? t("Too many questions right now — please wait a moment.") : t("The assistant couldn't answer. Please try again."));
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        if (live.current) setTurns([...history, { role: "assistant", content: acc }]);
      }
      if (!live.current) return;
      if (acc.trim()) await speak(acc);
      else if (auto) void startListening();
      else setPhase("idle");
    } catch (e) {
      if (!live.current) return;
      // Deliberately interrupted (interrupt() already moved the phase on, e.g. to
      // "listening") -- don't stomp on that by resetting back to idle here.
      if (e instanceof DOMException && e.name === "AbortError") return;
      setErr(e instanceof Error ? e.message : t("Something went wrong."));
      setTurns((t) => (t.at(-1)?.content ? t : t.slice(0, -1)));
      setPhase("idle");
    } finally {
      askCtrl.current = null;
    }
  }

  async function speak(text: string) {
    stopAudio();
    const ctrl = new AbortController();
    speechCtrl.current = ctrl;
    setPhase("speaking");
    try {
      const { data: s } = await supabase.auth.getSession();
      const res = await fetch("/api/speak-answer", {
        method: "POST", signal: ctrl.signal,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${s.session?.access_token ?? ""}` },
        body: JSON.stringify({ text: text.slice(0, MAX_SPEECH_CHARS) }),
      });
      if (!res.ok) throw new Error("speech failed");
      const blob = await res.blob();
      if (ctrl.signal.aborted || !live.current) return;
      const url = URL.createObjectURL(blob);
      audioUrl.current = url;
      const a = new Audio(url);
      audioEl.current = a;
      a.onended = () => {
        if (audioEl.current !== a) return;
        stopAudio();
        if (!live.current) return;
        if (auto) void startListening();
        else setPhase("idle");
      };
      a.onerror = () => { if (audioEl.current === a) { stopAudio(); if (live.current) setPhase("idle"); } };
      await a.play();
    } catch {
      if (!live.current || ctrl.signal.aborted) return; // interrupt() is already handling what's next
      // Silent fallback: the text reply is already on screen, just stop here.
      stopAudio();
      if (auto) void startListening(); else setPhase("idle");
    }
  }

  function interrupt() {
    // Whatever is happening, this always means "stop that and let me talk".
    askCtrl.current?.abort();
    stopAudio();
    void startListening();
  }

  const big = phase === "listening" ? { icon: Square, label: t("Stop and send"), action: stopListening, tone: "bg-destructive text-destructive-foreground" }
    : phase === "speaking" || phase === "thinking" ? { icon: Mic, label: t("Interrupt"), action: interrupt, tone: "bg-primary text-primary-foreground" }
    : { icon: Mic, label: t("Talk"), action: startListening, tone: "bg-primary text-primary-foreground" };
  const Icon = big.icon;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="rounded-2xl border border-gold/40 bg-card p-6 text-center shadow-soft">
        <div className="flex flex-col items-center gap-4">
          <button type="button" onClick={big.action} disabled={phase === "transcribing"}
            aria-label={big.label}
            className={cn(
              "flex size-28 items-center justify-center rounded-full shadow-lg transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60",
              big.tone,
              phase === "listening" && "animate-pulse",
            )}>
            {phase === "transcribing" ? <Loader2 className="size-10 animate-spin" /> : <Icon className="size-10" />}
          </button>
          <p className="font-sans text-lg font-semibold text-brown" role="status" aria-live="polite">
            {phase === "idle" && t("Tap to start talking")}
            {phase === "listening" && t("Listening… tap to stop")}
            {phase === "transcribing" && t("Working out what you said…")}
            {phase === "thinking" && t("Thinking… tap to interrupt")}
            {phase === "speaking" && t("Speaking… tap to interrupt and talk")}
          </p>
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} className="size-4 rounded border-input" />
            {t("Keep listening automatically after each reply")}
          </label>
        </div>
        {err && <p className="mt-4 text-sm text-destructive">{err}</p>}
      </div>

      {turns.length > 0 && (
        <div className="mt-6 max-h-[28rem] space-y-3 overflow-y-auto rounded-2xl border border-gold/30 bg-card/60 p-4" aria-live="polite">
          {turns.map((turn, i) => (
            <div key={i} dir="auto" className={turn.role === "user" ? "ml-auto max-w-[85%] rounded-lg bg-teal/15 px-3 py-2" : "max-w-[90%] whitespace-pre-wrap rounded-lg border border-gold/30 bg-card px-3 py-2"}>
              {turn.content || <span className="text-muted-foreground">{t("Thinking…")}</span>}
            </div>
          ))}
        </div>
      )}
      {turns.length === 0 && (
        <p className="mt-6 flex items-center justify-center gap-2 text-center text-sm text-muted-foreground">
          <MessageCircleHeart className="size-4" /> {t("Ask about anything you've learned, or read a letter or phrase aloud for feedback.")}
        </p>
      )}
    </div>
  );
}
