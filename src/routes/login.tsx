import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ErrorNote } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/lib/auth";
import { oauthReturnPath } from "@/lib/oauth-return-path";
import { AuthFrame } from "@/components/AuthFrame";
import { OAuthButtons } from "@/components/OAuthButtons";
import { useLanguage } from "@/components/LanguageProvider";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Log In — Quran From Scratch" },
      { name: "description", content: "Log in to continue your Arabic lessons." },
      { property: "og:title", content: "Log In — Quran From Scratch" },
      { property: "og:description", content: "Log in to continue your Arabic lessons." },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): { next?: string } =>
    typeof s["next"] === "string" ? { next: s["next"] } : {},
  component: Login,
});

function Login() {
  const { t } = useLanguage();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const navigate = useNavigate();
  const { user } = useAuth();
  const { next: rawNext } = Route.useSearch();
  const next = rawNext ? oauthReturnPath(rawNext) : null;
  const go = () => (next && next !== "/" ? window.location.assign(next) : navigate({ to: "/dashboard" }));

  useEffect(() => {
    if (user) go();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) { setErr("Please enter your email and password."); return; }
    setLoading(true);
    setErr("");
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setLoading(false);
    if (error) {
      if (/confirm/i.test(error.message)) setErr("Please verify your email first — check your inbox for the link we sent.");
      else if (/invalid/i.test(error.message)) setErr("That email and password don't match. Please try again.");
      else setErr(error.message);
      return;
    }
    go();
  };

  return (
    <AuthFrame title="Welcome back" arabic="أَهْلًا وَسَهْلًا">
      <OAuthButtons next={rawNext} />
      <form onSubmit={submit} noValidate className="space-y-4">
        {err && <ErrorNote>{t(err)}</ErrorNote>}
        <div>
          <Label htmlFor="email">{t("Email address")}</Label>
          <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <div className="flex items-center justify-between">
            <Label htmlFor="password">{t("Password")}</Label>
            <Link to="/forgot-password" className="text-xs text-primary underline">{t("Forgot password?")}</Link>
          </div>
          <Input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={loading}>
          {loading && <Loader2 className="animate-spin" />} {t("Log in")}
        </Button>
        <p className="text-center text-sm">{t("New here?")} <Link to="/register" search={{ next: rawNext }} className="font-semibold text-primary underline">{t("Create an account")}</Link></p>
      </form>
    </AuthFrame>
  );
}
