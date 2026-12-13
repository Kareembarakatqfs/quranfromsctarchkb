import { createFileRoute, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { AuthFrame } from "@/components/AuthFrame";
import { Button } from "@/components/ui/button";
import { ErrorNote } from "@/components/PageShell";

type OAuthResult = { data: { redirect_url?: string; redirect_to?: string; client?: { name?: string; uri?: string }; redirect_uri?: string; scope?: string; user?: { email?: string } } | null; error: { message: string } | null };
type OAuthApi = {
  getAuthorizationDetails: (id: string) => Promise<OAuthResult>;
  approveAuthorization: (id: string) => Promise<OAuthResult>;
  denyAuthorization: (id: string) => Promise<OAuthResult>;
};
const oauth = () => (supabase.auth as unknown as { oauth: OAuthApi }).oauth;

export const Route = createFileRoute("/.lovable/oauth/consent")({
  ssr: false,
  validateSearch: (s: Record<string, unknown>) => ({
    authorization_id: typeof s["authorization_id"] === "string" ? s["authorization_id"] : "",
  }),
  beforeLoad: async ({ search, location }) => {
    if (!search.authorization_id) throw new Error("This connection link is missing its authorization code.");
    const { data } = await supabase.auth.getSession();
    const next = location.pathname + location.searchStr;
    if (!data.session) throw redirect({ to: "/login", search: { next } });
  },
  loader: async ({ location }) => {
    const id = new URLSearchParams(location.search).get("authorization_id")!;
    const { data, error } = await oauth().getAuthorizationDetails(id);
    if (error) throw new Error("This connection request has expired or is invalid.");
    const immediate = data?.redirect_url ?? data?.redirect_to;
    if (immediate && !data?.client) throw redirect({ href: immediate });
    const { data: u } = await supabase.auth.getUser();
    return { ...data, email: u.user?.email ?? "" };
  },
  component: Consent,
  errorComponent: ({ error }) => (
    <AuthFrame title="Could not connect" arabic="">
      <ErrorNote>{error instanceof Error ? error.message : "Something went wrong."}</ErrorNote>
    </AuthFrame>
  ),
});

function scopeLabel(s: string) {
  if (s === "openid") return null;
  if (s === "email") return "Share your email address";
  if (s === "profile") return "Share your basic profile";
  return `Additional permission requested: ${s}`;
}

function Consent() {
  const details = Route.useLoaderData();
  const { authorization_id } = Route.useSearch();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const client = details?.client?.name ?? "An app";
  const scopes = (details?.scope ?? "").split(/\s+/).filter(Boolean).map(scopeLabel).filter(Boolean);

  async function decide(approve: boolean) {
    setBusy(true);
    setError(null);
    const { data, error } = approve
      ? await oauth().approveAuthorization(authorization_id)
      : await oauth().denyAuthorization(authorization_id);
    const target = data?.redirect_url ?? data?.redirect_to;
    if (error || !target) {
      setBusy(false);
      setError(approve ? "Could not approve the connection. Please try again." : "Could not cancel the connection. Please try again.");
      return;
    }
    window.location.href = target;
  }

  return (
    <AuthFrame title={`Connect ${client} to Quran From Scratch`} arabic="">
      <div className="space-y-4 text-sm">
        <p>{client} will be able to see your lessons, progress and test scores while you are signed in.</p>
        {details?.email && <p>Signed in as <strong>{details.email}</strong></p>}
        {(details?.client?.uri || details?.redirect_uri) && (
          <p className="break-all text-muted-foreground">{details.client?.uri ?? details.redirect_uri}</p>
        )}
        {scopes.length > 0 && <ul className="list-disc ps-5">{scopes.map((s) => <li key={s}>{s}</li>)}</ul>}
        <p className="text-muted-foreground">This does not bypass this app's permissions.</p>
        {error && <ErrorNote>{error}</ErrorNote>}
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button size="lg" className="flex-1" disabled={busy} onClick={() => decide(true)}>
            {busy && <Loader2 className="animate-spin" />} Approve
          </Button>
          <Button size="lg" variant="outline" className="flex-1" disabled={busy} onClick={() => decide(false)}>
            Cancel connection
          </Button>
        </div>
      </div>
    </AuthFrame>
  );
}
