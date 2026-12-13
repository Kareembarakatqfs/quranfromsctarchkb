import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { askLive } from "@/lib/liveAsk.server";

const Body = z.object({
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(4000) })).min(1).max(20),
});

export const Route = createFileRoute("/api/live-ask")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = request.headers.get("authorization") ?? "";
        const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
        if (!token) return new Response("Unauthorized", { status: 401 });
        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success || parsed.data.messages.at(-1)?.role !== "user") return new Response("Bad request", { status: 400 });
        return askLive({ token, ...parsed.data });
      },
    },
  },
});
