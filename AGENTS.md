<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Project rules
- Test answers live only in `public.questions` (admin-only RLS); students fetch questions via `get_test_questions` and are graded server-side via `submit_test` — never expose `correct_index` to the client.
- Roles live in `public.user_roles` and are checked with `has_role()`; there is no client path to grant admin.
- Editable site copy and the YouTube link are rows in `public.site_settings`, read with `useSettings()`.
- Protected pages live under `src/routes/_authenticated/`; visitors see lessons only through the `public_lessons()` function (no resource links).
- Letter Rush is a public, device-local practice game with pure question logic separate from React; it never uses or changes graded lesson tests.
- ThemeProvider owns device-local theme selection after hydration; semantic CSS tokens theme all pages, while lesson-slide-theme resets stage and PDF-export tokens to the original palette to preserve artwork.
- MCP server (src/lib/mcp) uses Supabase OAuth with caller-scoped clients and read-only tools; login/register honour a validated `next` so OAuth consent survives sign-in.
