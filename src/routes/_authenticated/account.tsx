import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, Loading } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth, useProfile } from "@/lib/auth";
import { COUNTRIES } from "@/lib/countries";
import { useLanguage } from "@/components/LanguageProvider";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({ meta: [{ title: "My Account — Quran From Scratch" }, { name: "robots", content: "noindex" }] }),
  component: Account,
});

function Account() {
  const { user } = useAuth();
  const { data: profile, isLoading } = useProfile();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { t, rich } = useLanguage();
  const [f, setF] = useState({ first_name: "", surname: "", age: "", city: "", country_of_origin: "" });
  const [saving, setSaving] = useState(false);
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [pwSaving, setPwSaving] = useState(false);

  useEffect(() => {
    if (profile) setF({ first_name: profile.first_name, surname: profile.surname, age: profile.age?.toString() ?? "", city: profile.city, country_of_origin: profile.country_of_origin });
  }, [profile]);

  if (isLoading) return <Loading />;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const age = Number(f.age);
    if (!f.first_name.trim() || !f.surname.trim()) return toast.error(t("Please enter your first name and surname."));
    if (!Number.isInteger(age) || age < 4 || age > 120) return toast.error(t("Please enter a valid age."));
    setSaving(true);
    const { error } = await supabase.from("profiles").update({ first_name: f.first_name.trim(), surname: f.surname.trim(), age, city: f.city.trim(), country_of_origin: f.country_of_origin }).eq("id", user!.id);
    setSaving(false);
    if (error) return toast.error(t("Could not save your details."));
    toast.success(t("Your details have been saved."));
    qc.invalidateQueries({ queryKey: ["profile"] });
  };

  const changePw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.next.length < 8) return toast.error(t("New password must be at least 8 characters."));
    if (pw.next !== pw.confirm) return toast.error(t("New passwords do not match."));
    setPwSaving(true);
    const { error } = await supabase.auth.updateUser({ password: pw.next, current_password: pw.current } as { password: string });
    setPwSaving(false);
    if (error) return toast.error(t(error.message));
    setPw({ current: "", next: "", confirm: "" });
    toast.success(t("Password updated."));
  };

  const logout = async () => { await supabase.auth.signOut(); navigate({ to: "/" }); };

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 sm:px-6 py-10">
      <h1 className="text-4xl font-bold">{t("My account")}</h1>
      <Card>
        <form onSubmit={save} className="space-y-4">
          {profile && profile.age === null && (
            <p className="rounded-md bg-teal/10 px-3 py-2 text-sm" role="status">
              {t("Welcome! Since you signed in with Google or Apple, please finish a few details below — including your age — before you start your lessons. If you are under 13, please ask a parent or guardian to help.")}
            </p>
          )}
          <p className="text-sm text-muted-foreground">{rich("Signed in as {email}", { email: <strong>{user?.email}</strong> })}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><Label htmlFor="fn">{t("First name")}</Label><Input id="fn" maxLength={60} value={f.first_name} onChange={(e) => setF({ ...f, first_name: e.target.value })} /></div>
            <div><Label htmlFor="sn">{t("Surname")}</Label><Input id="sn" maxLength={60} value={f.surname} onChange={(e) => setF({ ...f, surname: e.target.value })} /></div>
            <div><Label htmlFor="age">{t("Age")}</Label><Input id="age" type="number" value={f.age} onChange={(e) => setF({ ...f, age: e.target.value })} /></div>
            <div><Label htmlFor="city">{t("City or town")}</Label><Input id="city" maxLength={80} value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} /></div>
          </div>
          <div>
            <Label htmlFor="country">{t("Country of origin")}</Label>
            <select id="country" value={f.country_of_origin} onChange={(e) => setF({ ...f, country_of_origin: e.target.value })} className="h-10 w-full rounded-md border border-input bg-card px-3 text-sm">
              <option value="">{t("Select a country")}</option>
              {COUNTRIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <Button type="submit" disabled={saving}>{saving && <Loader2 className="animate-spin" />} {t("Save details")}</Button>
        </form>
      </Card>
      <Card>
        <h2 className="text-2xl font-bold">{t("Change password")}</h2>
        <form onSubmit={changePw} className="mt-4 space-y-4">
          <div><Label htmlFor="cur">{t("Current password")}</Label><Input id="cur" type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><Label htmlFor="np">{t("New password")}</Label><Input id="np" type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></div>
            <div><Label htmlFor="cp">{t("Confirm new password")}</Label><Input id="cp" type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} /></div>
          </div>
          <Button type="submit" variant="outline" disabled={pwSaving}>{pwSaving && <Loader2 className="animate-spin" />} {t("Update password")}</Button>
        </form>
      </Card>
      <Card>
        <h2 className="text-2xl font-bold">{t("Delete my account")}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{t("To delete your account and all your learning records, send a request through the Contact page using this email address.")}</p>
        <div className="mt-4 flex gap-3">
          <Button asChild variant="outline"><Link to="/contact">{t("Request deletion")}</Link></Button>
          <Button variant="ghost" onClick={logout}>{t("Log out")}</Button>
        </div>
      </Card>
    </div>
  );
}
