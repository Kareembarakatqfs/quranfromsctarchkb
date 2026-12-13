import { createClient } from "@supabase/supabase-js";
import { GatewayError, generateSpeech } from "@lovable.dev/ai-gateway";
import type { Database } from "@/integrations/supabase/types";
import { MAX_SPEECH_CHARS } from "@/lib/voiceQuestion";

/**
 * Reads an assistant answer aloud. The audio is streamed straight back to the
 * browser for immediate playback and never stored (no bucket, no table row).
 */
export async function speakAnswer(o: { token: string; text: string }): Promise<Response> {
  const text = o.text.trim();
  if (!text || text.length > MAX_SPEECH_CHARS) return new Response("Bad request", { status: 400 });
  const db = createClient<Database>(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!, {
    global: { headers: { Authorization: `Bearer ${o.token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: u, error: ue } = await db.auth.getUser(o.token);
  if (ue || !u.user) return new Response("Unauthorized", { status: 401 });
  try {
    const audio = await generateSpeech({
      model: "openai/gpt-4o-mini-tts",
      input: text,
      voice: "coral",
      response_format: "mp3",
      instructions: "Speak warmly and clearly, like a patient teacher.",
    });
    return audio.toResponse({ headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("speak-answer failed", e instanceof GatewayError ? e.code : e);
    const status = e instanceof GatewayError && e.httpStatus === 429 ? 429 : e instanceof GatewayError && e.httpStatus === 402 ? 402 : 502;
    return new Response("Speech is unavailable right now.", { status });
  }
}
