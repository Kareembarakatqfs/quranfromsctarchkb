/**
 * Where Google/Apple sign-in should send the browser back to. It always lands on
 * /login, which already watches for a signed-in user and forwards to `next` (or the
 * dashboard) once Supabase finishes the exchange -- the same path a typed-password
 * login already uses, so there is no separate OAuth callback route to maintain.
 */
export function oauthRedirectTo(rawNext?: string): string {
  const origin = window.location.origin;
  return typeof rawNext === "string" && rawNext ? `${origin}/login?next=${encodeURIComponent(rawNext)}` : `${origin}/login`;
}

export function oauthReturnPath(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(value)) return "/";
  // A fixed parsing origin keeps route search validation safe during SSR.
  const origin = "https://app.invalid";
  try {
    const target = new URL(value, origin);
    if (target.origin !== origin || target.pathname.startsWith("//")) return "/";
    return target.pathname + target.search + target.hash;
  } catch {
    return "/";
  }
}
