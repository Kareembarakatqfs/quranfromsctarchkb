import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "list_my_test_results",
  title: "List my test results",
  description: "List the signed-in student's test scores, newest first.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_args, ctx) => {
    const userId = ctx.getUserId();
    if (!userId) throw new ToolError("Not signed in.");
    const db = supabaseForUser(ctx);
    const { data, error } = await db
      .from("test_attempts")
      .select("id, test_id, correct_count, total, percentage, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new ToolError("Could not load test results.");
    const results = (data ?? []).map((r) => ({
      id: r.id, test_id: r.test_id, correct: r.correct_count, total: r.total, percentage: r.percentage, taken_at: r.created_at,
    }));
    return {
      content: [{ type: "text", text: results.map((r) => `${r.taken_at}: ${r.correct}/${r.total} (${r.percentage}%)`).join("\n") || "No tests taken yet." }],
      structuredContent: { results },
    };
  },
});
