import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "get_my_progress",
  title: "Get my lesson progress",
  description: "Show which lessons the signed-in student has viewed or completed.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_args, ctx) => {
    const userId = ctx.getUserId();
    if (!userId) throw new ToolError("Not signed in.");
    const db = supabaseForUser(ctx);
    const { data, error } = await db
      .from("lesson_progress")
      .select("lesson_id, completed, completed_at, last_viewed_at, lessons(title)")
      .eq("user_id", userId)
      .limit(200);
    if (error) throw new ToolError("Could not load progress.");
    const progress = (data ?? []).map((p) => ({
      lesson_id: p.lesson_id,
      lesson_title: (p.lessons as unknown as { title: string } | null)?.title ?? "",
      completed: p.completed,
      completed_at: p.completed_at,
      last_viewed_at: p.last_viewed_at,
    }));
    return {
      content: [{ type: "text", text: progress.map((p) => `${p.lesson_title}: ${p.completed ? "completed" : "in progress"}`).join("\n") || "No lessons started yet." }],
      structuredContent: { progress },
    };
  },
});
