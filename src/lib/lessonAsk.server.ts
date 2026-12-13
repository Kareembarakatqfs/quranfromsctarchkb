import { createClient } from "@supabase/supabase-js";
import { GatewayError, streamResponse } from "@lovable.dev/ai-gateway";
import type { Database } from "@/integrations/supabase/types";
import { lessonContext } from "@/lib/lessonContext";

export type AskTurn = { role: "user" | "assistant"; content: string };

const SYSTEM = `You are a patient tutor on "Quran From Scratch", helping a beginner student with ONE lesson.
Answer only from the lesson content provided. If the answer is not in the lesson, say so briefly and suggest what the lesson does cover.
Never invent Qur'anic text, ayah references or rulings. Quote Arabic exactly as it appears in the lesson. Keep answers short, warm and simple.
Reply in the language the student writes in. Do not give answers to the lesson's graded test.`;

export async function askLesson(o: { token: string; lessonId: string; messages: AskTurn[] }): Promise<Response> {
  const db = createClient<Database>(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!, {
    global: { headers: { Authorization: `Bearer ${o.token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: u, error: ue } = await db.auth.getUser(o.token);
  if (ue || !u.user) return new Response("Unauthorized", { status: 401 });
  // RLS: only published lessons (or admins) are readable.
  const { data: lesson } = await db.from("lessons").select("title,description,objectives,slide_deck").eq("id", o.lessonId).maybeSingle();
  if (!lesson) return new Response("Not found", { status: 404 });

  let stream;
  try {
    stream = await streamResponse({
      model: "openai/gpt-6-astra",
      instructions: `${SYSTEM}\n\n--- LESSON CONTENT ---\n${lessonContext(lesson)}`,
      input: o.messages.map((m) => ({ role: m.role, content: m.content })),
    });
  } catch (e) {
    console.error("lesson-ask start failed", e instanceof GatewayError ? e.code : e);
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
        console.error("lesson-ask stream failed", e instanceof GatewayError ? e.code : e);
        ctrl.enqueue(enc.encode("\n\n[The answer was interrupted. Please try again.]"));
      }
      ctrl.close();
    },
  });
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}
