import { createClient } from "@supabase/supabase-js";
import { GatewayError, streamResponse } from "@lovable.dev/ai-gateway";
import type { Database } from "@/integrations/supabase/types";
import { lessonContext } from "@/lib/lessonContext";

export type AskTurn = { role: "user" | "assistant"; content: string };

const SYSTEM = `You are a warm, patient AI tutor having a spoken conversation with a beginner student on
"Quran From Scratch", a site that teaches Arabic letters and the basics of reading the Qur'an.
Your words are read aloud by text-to-speech, so: keep replies short (1-3 sentences unless asked for
more), use simple everyday language, avoid bullet points, markdown or long lists, and spell things out
the way you'd say them out loud.

Answer only from the lesson content provided below -- across every lesson the student has access to.
If something isn't covered yet, say so briefly and encourage the student rather than inventing it.
Never invent Qur'anic text, ayah references or tajweed rulings; quote Arabic exactly as it appears in
the lessons. If the student reads or recites something aloud, gently say whether it sounded right and,
if not, what to adjust -- you are listening to their own speech transcribed, not a recording you can
hear directly, so judge only what the transcript shows. Do not give away answers to the graded tests.
Reply in the language the student speaks in.`;

export async function askLive(o: { token: string; messages: AskTurn[] }): Promise<Response> {
  const db = createClient<Database>(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!, {
    global: { headers: { Authorization: `Bearer ${o.token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: u, error: ue } = await db.auth.getUser(o.token);
  if (ue || !u.user) return new Response("Unauthorized", { status: 401 });

  // RLS: only published lessons (or admins) are readable.
  const { data: lessons, error: le } = await db
    .from("lessons")
    .select("title,description,objectives,slide_deck")
    .eq("published", true)
    .order("sort_order");
  if (le) return new Response("Lessons unavailable", { status: 502 });

  const context = (lessons ?? []).map((l) => lessonContext(l)).join("\n\n---\n\n").slice(0, 20_000);

  let stream;
  try {
    stream = await streamResponse({
      model: "openai/gpt-6-astra",
      instructions: `${SYSTEM}\n\n--- EVERYTHING TAUGHT SO FAR ---\n${context}`,
      input: o.messages.map((m) => ({ role: m.role, content: m.content })),
    });
  } catch (e) {
    console.error("live-ask start failed", e instanceof GatewayError ? e.code : e);
    const status = e instanceof GatewayError && e.httpStatus === 429 ? 429 : e instanceof GatewayError && e.httpStatus === 402 ? 402 : 502;
    return new Response("The assistant is unavailable right now.", { status });
  }
  const enc = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(ctrl) {
      try {
        for await (const ev of stream) {
          if (ev.type === "response.output_text.delta") ctrl.enqueue(enc.encode(ev.delta));
        }
      } catch (e) {
        console.error("live-ask stream failed", e instanceof GatewayError ? e.code : e);
        ctrl.enqueue(enc.encode("\n\n[The answer was interrupted. Please try again.]"));
      }
      ctrl.close();
    },
  });
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}
