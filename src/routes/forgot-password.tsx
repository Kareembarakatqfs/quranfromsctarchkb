import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ErrorNote } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthFrame } from "@/components/AuthFrame";
import { useLanguage } from "@/components/LanguageProvider";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [
      { title: "Reset Password — Quran From Scratch" },
      { name: "description", content: "Request a password reset link for your Quran From Scratch account." },
      { property: "og:title", content: "Reset Password — Quran From Scratch" },
      { property: "og:description", content: "Request a password reset link for your Quran From Scratch account." },
    ],
  }),
  component: Forgot,
});

function Forgot() {
  const { t, rich } = useLanguage();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) { setErr("Please enter a valid email address."); return; }
    setLoading(true);
    setErr("");
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
    setLoading(false);
    if (error) { setErr(error.message); return; }
    setSent(true);
  };
  return (
    <AuthFrame title="Forgot your password?" arabic="لَا بَأْس">
      {sent ? (
        <div className="text-center" role="status">
          <p>{rich("If an account exists for {email}, a reset link is on its way. Check your inbox.", { email: <strong>{email}</strong> })}</p>
          <Button asChild className="mt-6"><Link to="/login">{t("Back to log in")}</Link></Button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          {err && <ErrorNote>{t(err)}</ErrorNote>}
          <div>
            <Label htmlFor="email">{t("Email address")}</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={loading}>{loading && <Loader2 className="animate-spin" />} {t("Send reset link")}</Button>
          <p className="text-center text-sm"><Link to="/login" className="text-primary underline">{t("Back to log in")}</Link></p>
        </form>
      )}
    </AuthFrame>
  );
}
