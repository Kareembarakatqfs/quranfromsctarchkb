import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { buildSlidesPdf } from "@/lib/slidesPdf.server";

const Body = z.object({
  lessonId: z.string().uuid(),
  images: z.array(z.string().startsWith("data:image/jpeg;base64,").max(3_000_000)).min(1).max(40),
  timeZone: z.string().max(64).optional(),
  lang: z.string().max(8).optional(),
});

export const Route = createFileRoute("/api/slides-pdf")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = request.headers.get("authorization") ?? "";
        const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
        if (!token) return new Response("Unauthorized", { status: 401 });
        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return new Response("Bad request", { status: 400 });
        return buildSlidesPdf({ token, origin: new URL(request.url).origin, ...parsed.data });
      },
    },
  },
});
