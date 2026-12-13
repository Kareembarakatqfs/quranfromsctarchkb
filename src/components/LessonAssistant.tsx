import { useEffect, useRef, useState } from "react";
import { Mic, MessageCircleQuestion, Send, Square, VolumeX } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/components/LanguageProvider";
import { MAX_QUESTION_BYTES, MAX_QUESTION_SECONDS, MAX_SPEECH_CHARS } from "@/lib/voiceQuestion";

type Turn = { role: "user" | "assistant"; content: string };

export function LessonAssistant({ lessonId }: { lessonId: string }) {
  const { t } = useLanguage();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const stop = useRef<AbortController | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const recTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const audioEl = useRef<HTMLAudioElement | null>(null);
  const audioUrl = useRef<string | null>(null);
  const speechCtrl = useRef<AbortController | null>(null);

  function stopAudio() {
    speechCtrl.current?.abort(); speechCtrl.current = null;
    if (audioEl.current) { audioEl.current.pause(); audioEl.current.src = ""; audioEl.current = null; }
    if (audioUrl.current) { URL.revokeObjectURL(audioUrl.current); audioUrl.current = null; }
    setSpeaking(false);
  }

  useEffect(() => () => {
    if (recTimer.current) clearTimeout(recTimer.current);
    rec.current?.stream.getTracks().forEach((tr) => tr.stop());
    stopAudio();
  }, []);

  // Reads a finished answer aloud. Failures are silent: the text answer is already on screen.
  async function speakAnswer(text: string) {
    stopAudio();
    const ctrl = new AbortController();
    speechCtrl.current = ctrl;
    setSpeaking(true);
    try {
      const { data: s } = await supabase.auth.getSession();
      const res = await fetch("/api/speak-answer", {
        method: "POST", signal: ctrl.signal,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${s.session?.access_token ?? ""}` },
        body: JSON.stringify({ text: text.slice(0, MAX_SPEECH_CHARS) }),
      });
      if (!res.ok) throw new Error("speech failed");
      const blob = await res.blob();
      if (ctrl.signal.aborted) return;
      const url = URL.createObjectURL(blob);
      audioUrl.current = url;
      const a = new Audio(url);
      audioEl.current = a;
      a.onended = () => { if (audioEl.current === a) stopAudio(); };
      a.onerror = () => { if (audioEl.current === a) stopAudio(); };
      await a.play();
    } catch {
      if (speechCtrl.current === ctrl || !speechCtrl.current) stopAudio();
    }
  }

  async function ask(e?: React.FormEvent, spoken?: string) {
    e?.preventDefault();
    const text = (spoken ?? q).trim();
    if (!text || busy) return;
    stopAudio();
    const history: Turn[] = [...turns, { role: "user", content: text }];
    setTurns([...history, { role: "assistant", content: "" }]);
    setQ(""); setErr(null); setBusy(true);
    const ctrl = new AbortController();
    stop.current = ctrl;
    try {
      const { data: s } = await supabase.auth.getSession();
      const res = await fetch("/api/lesson-ask", {
        method: "POST", signal: ctrl.signal,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${s.session?.access_token ?? ""}` },
        body: JSON.stringify({ lessonId, messages: history.slice(-20) }),
      });
      if (!res.ok || !res.body) throw new Error(res.status === 429 ? t("Too many questions right now — please wait a moment.") : t("The assistant couldn't answer. Please try again."));
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        setTurns([...history, { role: "assistant", content: acc }]);
      }
      if (spoken !== undefined && acc.trim()) void speakAnswer(acc);
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) {
        setErr(e instanceof Error ? e.message : t("Something went wrong."));
        setTurns((t) => (t.at(-1)?.content ? t : t.slice(0, -1)));
        setQ(text);
      }
    } finally {
      setBusy(false); stop.current = null;
    }
  }

  async function startSpeaking() {
    if (busy || recording || transcribing) return;
    stopAudio();
    setErr(null);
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
      if (recTimer.current) clearTimeout(recTimer.current);
      setRecording(false);
      void sendSpeech(new Blob(chunks, { type: r.mimeType || "audio/webm" }));
    };
    r.start();
    setRecording(true);
    recTimer.current = setTimeout(() => { if (r.state === "recording") r.stop(); }, MAX_QUESTION_SECONDS * 1000);
  }

  function stopSpeaking() {
    rec.current?.stop();
  }

  async function sendSpeech(audio: Blob) {
    if (audio.size === 0) return;
    if (audio.size > MAX_QUESTION_BYTES) { setErr(t("That recording was too long. Please try a shorter one.")); return; }
    setTranscribing(true);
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
      if (!text) { setErr(t("We couldn't hear that. Please try again.")); return; }
      setTranscribing(false);
      void ask(undefined, text);
    } catch (e) {
      setErr(e instanceof Error ? e.message : t("We couldn't hear that. Please try again."));
    } finally {
      setTranscribing(false);
    }
  }

  return (
    <div className="mt-3">
      <p className="text-sm text-muted-foreground">{t("Ask anything about this lesson. Answers come only from the lesson's content.")}</p>
      {turns.length > 0 && (
        <div className="mt-4 max-h-96 space-y-3 overflow-y-auto" aria-live="polite">
          {turns.map((turn, i) => (
            <div key={i} dir="auto" className={turn.role === "user" ? "ml-auto max-w-[85%] rounded-lg bg-teal/15 px-3 py-2" : "max-w-[90%] whitespace-pre-wrap rounded-lg border border-gold/30 bg-card px-3 py-2"}>
              {turn.content || <span className="text-muted-foreground">{t("Thinking…")}</span>}
            </div>
          ))}
        </div>
      )}
      {err && <p className="mt-3 text-sm text-destructive">{err}</p>}
      <form onSubmit={ask} className="mt-4 grid grid-cols-[minmax(0,1fr)_auto_auto] gap-2">
        <label htmlFor="lesson-q" className="sr-only">{t("Your question")}</label>
        <input id="lesson-q" dir="auto" value={q} onChange={(e) => setQ(e.target.value)} maxLength={1000}
          placeholder={transcribing ? t("Listening to your question…") : t("e.g. Which letters echo?")}
          disabled={transcribing}
          className="min-h-11 min-w-0 rounded-md border border-input bg-background px-3 text-base focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring" />
        {recording ? (
          <Button type="button" size="lg" variant="destructive" onClick={stopSpeaking} aria-label={t("Stop recording")}>
            <Square />
          </Button>
        ) : (
          <Button type="button" size="lg" variant="outline" onClick={startSpeaking} disabled={busy || transcribing} aria-label={t("Speak your question")}>
            <Mic />
          </Button>
        )}
        {busy
          ? <Button type="button" size="lg" variant="outline" onClick={() => stop.current?.abort()}><Square /> {t("Stop")}</Button>
          : <Button type="submit" size="lg" disabled={!q.trim() || transcribing}><Send /> {t("Ask")}</Button>}
      </form>
      {speaking && (
        <div className="mt-2 flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <Button type="button" size="lg" variant="outline" onClick={stopAudio}><VolumeX /> {t("Stop speaking")}</Button>
          <span>{t("Reading the answer aloud…")}</span>
        </div>
      )}
      {recording && (
        <p role="status" className="mt-2 flex items-center gap-2 text-sm text-destructive">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-destructive" aria-hidden />
          {t("Listening… (up to 20 seconds)")}
        </p>
      )}
    </div>
  );
}

export const AssistantIcon = MessageCircleQuestion;
