import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ErrorNote } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthFrame } from "@/components/AuthFrame";
import { useLanguage } from "@/components/LanguageProvider";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Choose a New Password — Quran From Scratch" },
      { name: "description", content: "Set a new password for your Quran From Scratch account." },
      { property: "og:title", content: "Choose a New Password — Quran From Scratch" },
      { property: "og:description", content: "Set a new password for your Quran From Scratch account." },
    ],
  }),
  component: Reset,
});

function Reset() {
  const { t } = useLanguage();
  const [ready, setReady] = useState(false);
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setReady(true);
    });
    if (window.location.hash.includes("type=recovery")) setReady(true);
    supabase.auth.getSession().then(({ data }) => data.session && setReady(true));
    return () => data.subscription.unsubscribe();
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 8) { setErr("Password must be at least 8 characters."); return; }
    if (pw !== confirm) { setErr("Passwords do not match."); return; }
    setLoading(true);
    setErr("");
    const { error } = await supabase.auth.updateUser({ password: pw });
    setLoading(false);
    if (error) { setErr(error.message); return; }
    setDone(true);
    setTimeout(() => navigate({ to: "/dashboard" }), 1500);
  };

  return (
    <AuthFrame title="Choose a new password" arabic="كَلِمَةُ ٱلسِّرّ">
      {done ? (
        <p className="text-center" role="status">{t("Your password has been updated. Taking you to your dashboard…")}</p>
      ) : !ready ? (
        <div className="text-center">
          <p>{t("This page only works from the link in your password reset email.")}</p>
          <Button asChild className="mt-4"><Link to="/forgot-password">{t("Request a new link")}</Link></Button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          {err && <ErrorNote>{t(err)}</ErrorNote>}
          <div><Label htmlFor="pw">{t("New password")}</Label><Input id="pw" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></div>
          <div><Label htmlFor="cf">{t("Confirm new password")}</Label><Input id="cf" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></div>
          <Button type="submit" size="lg" className="w-full" disabled={loading}>{loading && <Loader2 className="animate-spin" />} {t("Update password")}</Button>
        </form>
      )}
    </AuthFrame>
  );
}
