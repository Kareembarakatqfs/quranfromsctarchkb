import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { checkPronunciation } from "@/lib/pronounce.server";
import { MAX_RECORDING_BYTES } from "@/lib/pronunciation";

const Fields = z.object({ lessonId: z.string().uuid(), target: z.string().min(1).max(200) });

export const Route = createFileRoute("/api/pronounce")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = request.headers.get("authorization") ?? "";
        const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
        if (!token) return new Response("Unauthorized", { status: 401 });
        const len = Number(request.headers.get("content-length") ?? 0);
        if (len > MAX_RECORDING_BYTES + 10000) return new Response("Recording too large", { status: 400 });
        const form = await request.formData().catch(() => null);
        const audio = form?.get("audio");
        const parsed = Fields.safeParse({ lessonId: form?.get("lessonId"), target: form?.get("target") });
        if (!parsed.success || !(audio instanceof Blob)) return new Response("Bad request", { status: 400 });
        return checkPronunciation({ token, ...parsed.data, audio });
      },
    },
  },
});
