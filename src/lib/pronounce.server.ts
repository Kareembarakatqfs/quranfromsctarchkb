import { createClient } from "@supabase/supabase-js";
import { GatewayError, transcribeAudio } from "@lovable.dev/ai-gateway";
import type { Database } from "@/integrations/supabase/types";
import { validateDeck } from "@/lib/slideDeck";
import { arabicTargets, judgeRecitation, MAX_RECORDING_BYTES, type Verdict } from "@/lib/pronunciation";

const FEEDBACK: Record<Verdict, string> = {
  match: "Well done — that matched.",
  mismatch: "That didn't quite match. Listen to your teacher and try again.",
  nothing: "We couldn't hear any Arabic. Try again a little closer to the microphone.",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

/** Audio is transcribed in memory and discarded; nothing is stored. */
export async function checkPronunciation(o: { token: string; lessonId: string; target: string; audio: Blob }): Promise<Response> {
  if (o.audio.size === 0 || o.audio.size > MAX_RECORDING_BYTES) return new Response("Recording too large", { status: 400 });
  const db = createClient<Database>(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!, {
    global: { headers: { Authorization: `Bearer ${o.token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: u, error: ue } = await db.auth.getUser(o.token);
  if (ue || !u.user) return new Response("Unauthorized", { status: 401 });
  // RLS: only published lessons (or admins) are readable.
  const { data: lesson } = await db.from("lessons").select("slide_deck").eq("id", o.lessonId).maybeSingle();
  if (!lesson) return new Response("Not found", { status: 404 });
  const checked = lesson.slide_deck ? validateDeck(lesson.slide_deck) : null;
  const targets = arabicTargets(checked?.ok ? checked.deck : null);
  if (!targets.includes(o.target)) return new Response("Bad target", { status: 400 });

  let heard: string;
  try {
    const type = o.audio.type || "audio/webm";
    const ext = type.includes("mp4") ? "mp4" : type.includes("ogg") ? "ogg" : "webm";
    const file = new File([o.audio], `recording.${ext}`, { type });
    const res = await transcribeAudio({ model: "openai/gpt-transcribe", file, language: "ar" });
    heard = String((res as { text?: string }).text ?? "");
  } catch (e) {
    console.error("pronounce failed", e instanceof GatewayError ? e.code : e);
    const status = e instanceof GatewayError && e.httpStatus === 429 ? 429 : e instanceof GatewayError && e.httpStatus === 402 ? 402 : 502;
    return new Response("Pronunciation check is unavailable right now.", { status });
  }
  const verdict = judgeRecitation(o.target, heard);
  return json({ verdict, feedback: FEEDBACK[verdict] });
}
