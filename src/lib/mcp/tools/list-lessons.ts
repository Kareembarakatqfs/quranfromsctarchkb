import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "list_lessons",
  title: "List lessons",
  description: "List the published lessons the signed-in student can see, in course order.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_args, ctx) => {
    const db = supabaseForUser(ctx);
    const { data, error } = await db
      .from("lessons")
      .select("id, title, description, objectives, sort_order, is_sample")
      .eq("published", true)
      .order("sort_order")
      .limit(200);
    if (error) throw new ToolError("Could not load lessons.");
    const lessons = (data ?? []).map((l) => ({
      id: l.id, title: l.title, description: l.description, objectives: l.objectives, is_sample: l.is_sample,
    }));
    return {
      content: [{ type: "text", text: lessons.map((l) => `${l.id}: ${l.title}`).join("\n") || "No lessons yet." }],
      structuredContent: { lessons },
    };
  },
});
