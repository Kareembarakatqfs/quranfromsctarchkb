import { createClient } from "@supabase/supabase-js";
import { GatewayError, transcribeAudio } from "@lovable.dev/ai-gateway";
import type { Database } from "@/integrations/supabase/types";
import { MAX_QUESTION_BYTES } from "@/lib/voiceQuestion";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

/**
 * Turns a recorded question into text so a student can speak it instead of typing it.
 * The audio is transcribed in memory and discarded -- nothing is stored. Unlike the
 * pronunciation trial (always Arabic), a question can be asked in any of the site's
 * languages, so no language hint is given here and the model auto-detects it.
 */
export async function transcribeQuestion(o: { token: string; audio: Blob }): Promise<Response> {
  if (o.audio.size === 0 || o.audio.size > MAX_QUESTION_BYTES) return new Response("Recording too large", { status: 400 });
  const db = createClient<Database>(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!, {
    global: { headers: { Authorization: `Bearer ${o.token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: u, error: ue } = await db.auth.getUser(o.token);
  if (ue || !u.user) return new Response("Unauthorized", { status: 401 });

  try {
    const type = o.audio.type || "audio/webm";
    const ext = type.includes("mp4") ? "mp4" : type.includes("ogg") ? "ogg" : "webm";
    const file = new File([o.audio], `question.${ext}`, { type });
    const res = await transcribeAudio({ model: "openai/gpt-transcribe", file });
    return json({ text: String((res as { text?: string }).text ?? "") });
  } catch (e) {
    console.error("transcribe-question failed", e instanceof GatewayError ? e.code : e);
    const status = e instanceof GatewayError && e.httpStatus === 429 ? 429 : e instanceof GatewayError && e.httpStatus === 402 ? 402 : 502;
    return new Response("Transcription is unavailable right now.", { status });
  }
}
