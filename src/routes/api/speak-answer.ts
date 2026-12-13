import { createFileRoute } from "@tanstack/react-router";
import { speakAnswer } from "@/lib/speakAnswer.server";

export const Route = createFileRoute("/api/speak-answer")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = request.headers.get("authorization") ?? "";
        const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
        if (!token) return new Response("Unauthorized", { status: 401 });
        const body = (await request.json().catch(() => null)) as { text?: unknown } | null;
        if (!body || typeof body.text !== "string") return new Response("Bad request", { status: 400 });
        return speakAnswer({ token, text: body.text });
      },
    },
  },
});
