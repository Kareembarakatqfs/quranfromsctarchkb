import { createFileRoute } from "@tanstack/react-router";
import { transcribeQuestion } from "@/lib/transcribeQuestion.server";
import { MAX_QUESTION_BYTES } from "@/lib/voiceQuestion";

export const Route = createFileRoute("/api/transcribe-question")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = request.headers.get("authorization") ?? "";
        const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
        if (!token) return new Response("Unauthorized", { status: 401 });
        const len = Number(request.headers.get("content-length") ?? 0);
        if (len > MAX_QUESTION_BYTES + 10000) return new Response("Recording too large", { status: 400 });
        const form = await request.formData().catch(() => null);
        const audio = form?.get("audio");
        if (!(audio instanceof Blob)) return new Response("Bad request", { status: 400 });
        return transcribeQuestion({ token, audio });
      },
    },
  },
});
