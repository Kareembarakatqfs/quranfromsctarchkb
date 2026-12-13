import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/components/LanguageProvider";
import { isVerdict, MAX_RECORDING_BYTES, MAX_RECORDING_SECONDS, type Verdict } from "@/lib/pronunciation";

type Result = { verdict: Verdict; feedback: string };

export function PronunciationPractice({ lessonId, targets }: { lessonId: string; targets: string[] }) {
  const { t } = useLanguage();
  const [target, setTarget] = useState(targets[0] ?? "");
  const [state, setState] = useState<"idle" | "recording" | "checking">("idle");
  const [result, setResult] = useState<Result | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); rec.current?.stream.getTracks().forEach((tr) => tr.stop()); }, []);

  async function start() {
    setErr(null); setResult(null);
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
      void send(new Blob(chunks, { type: r.mimeType || "audio/webm" }));
    };
    r.start();
    setState("recording");
    timer.current = setTimeout(() => { if (r.state === "recording") r.stop(); }, MAX_RECORDING_SECONDS * 1000);
  }

  async function send(audio: Blob) {
    if (audio.size > MAX_RECORDING_BYTES) { setErr(t("That recording was too long. Please try a shorter one.")); setState("idle"); return; }
    setState("checking");
    try {
      const { data: s } = await supabase.auth.getSession();
      const fd = new FormData();
      fd.append("audio", audio); fd.append("lessonId", lessonId); fd.append("target", target);
      const res = await fetch("/api/pronounce", { method: "POST", headers: { Authorization: `Bearer ${s.session?.access_token ?? ""}` }, body: fd });
      if (!res.ok) throw new Error(res.status === 429 ? "Too many tries right now — please wait a moment." : "We couldn't check your recording. Please try again.");
      const body = (await res.json()) as { verdict?: unknown; feedback?: unknown };
      if (!isVerdict(body.verdict)) throw new Error("We couldn't check your recording. Please try again.");
      setResult({ verdict: body.verdict, feedback: String(body.feedback ?? "") });
    } catch (e) {
      setErr(t(e instanceof Error ? e.message : "We couldn't check your recording. Please try again."));
    }
    setState("idle");
  }

  const tone = result?.verdict === "match" ? "border-primary/40 bg-primary/10" : "border-border bg-muted";
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{t("Pick a letter or word from the slides, tap the microphone and say it.")}</p>
      <label className="block text-sm font-medium">
        {t("What to say")}
        <select value={target} onChange={(e) => { setTarget(e.target.value); setResult(null); }} disabled={state !== "idle"}
          className="mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 font-arabic text-xl" dir="rtl" lang="ar">
          {targets.map((x) => <option key={x} value={x}>{x}</option>)}
        </select>
      </label>
      <div className="flex flex-wrap items-center gap-3">
        {state === "recording" ? (
          <Button size="lg" variant="destructive" onClick={() => rec.current?.stop()}><Square /> {t("Stop")}</Button>
        ) : (
          <Button size="lg" onClick={start} disabled={state === "checking" || !target}><Mic /> {state === "checking" ? t("Checking…") : t("Record")}</Button>
        )}
        {state === "recording" && (
          <span role="status" className="flex items-center gap-2 text-sm text-destructive">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-destructive" aria-hidden />
            {t("Recording… (up to 8 seconds)")}
          </span>
        )}
      </div>
      {result && (
        <div role="status" className={`rounded-md border p-3 text-sm ${tone}`}>
          <strong>{result.verdict === "match" ? t("Matched") : result.verdict === "mismatch" ? t("Not a match") : t("Nothing heard")}</strong>
          {" — "}{t(result.feedback)}
        </div>
      )}
      {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
    </div>
  );
}
