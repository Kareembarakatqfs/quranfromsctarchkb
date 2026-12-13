import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Loader2, MailCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ErrorNote } from "@/components/PageShell";
import { AuthFrame } from "@/components/AuthFrame";
import { OAuthButtons } from "@/components/OAuthButtons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { oauthReturnPath } from "@/lib/oauth-return-path";
import { COUNTRIES } from "@/lib/countries";
import { useLanguage } from "@/components/LanguageProvider";

export const Route = createFileRoute("/register")({
  head: () => ({
    meta: [
      { title: "Register — Quran From Scratch" },
      { name: "description", content: "Create your free Quran From Scratch student account." },
      { property: "og:title", content: "Register — Quran From Scratch" },
      { property: "og:description", content: "Create your free Quran From Scratch student account." },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): { next?: string } =>
    typeof s["next"] === "string" ? { next: s["next"] } : {},
  component: Register,
});

const emailRe = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function Register() {
  const { t, rich } = useLanguage();
  const { next: rawNext } = Route.useSearch();
  const [f, setF] = useState({ first_name: "", surname: "", email: "", password: "", confirm: "", age: "", city: "", country: "" });
  const [countryQuery, setCountryQuery] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState("");
  const [done, setDone] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  const countries = useMemo(() => {
    const s = countryQuery.trim().toLowerCase();
    return COUNTRIES.filter((c) => !s || c.toLowerCase().includes(s));
  }, [countryQuery]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!f.first_name.trim()) er.first_name = "Please enter your first name.";
    if (!f.surname.trim()) er.surname = "Please enter your surname.";
    if (!emailRe.test(f.email.trim())) er.email = "Please enter a valid email address.";
    if (f.password.length < 8) er.password = "Password must be at least 8 characters.";
    if (f.password !== f.confirm) er.confirm = "Passwords do not match.";
    const age = Number(f.age);
    if (!f.age || !Number.isInteger(age) || age < 4 || age > 120) er.age = "Please enter your age (a whole number).";
    if (!f.city.trim()) er.city = "Please enter your city or town.";
    if (!f.country) er.country = "Please choose your country of origin.";
    setErrors(er);
    if (Object.keys(er).length) return;
    setLoading(true);
    setServerError("");
    const { data, error } = await supabase.auth.signUp({
      email: f.email.trim(),
      password: f.password,
      options: {
        emailRedirectTo: rawNext && oauthReturnPath(rawNext) !== "/" ? new URL(oauthReturnPath(rawNext), window.location.origin).href : `${window.location.origin}/dashboard`,
        data: { first_name: f.first_name.trim(), surname: f.surname.trim(), age, city: f.city.trim(), country_of_origin: f.country },
      },
    });
    setLoading(false);
    if (error) {
      setServerError(/already|registered/i.test(error.message) ? "An account with this email already exists. Please log in instead." : error.message);
      return;
    }
    if (data.user && data.user.identities && data.user.identities.length === 0) {
      setServerError("An account with this email already exists. Please log in instead.");
      return;
    }
    setDone(true);
  };

  if (done)
    return (
      <AuthFrame title="Check your email" arabic="مَرْحَبًا">
        <div className="text-center" role="status">
          <MailCheck className="mx-auto size-12 text-teal" />
          <p className="mt-4">{rich("Your account has been created. We've sent a verification link to {email}.", { email: <strong>{f.email}</strong> })}</p>
          <p className="mt-2 text-sm text-muted-foreground">{t("Click the link in that email to activate your account, then log in.")}</p>
          <Button asChild className="mt-6"><Link to="/login">{t("Go to log in")}</Link></Button>
        </div>
      </AuthFrame>
    );

  const field = (k: keyof typeof f, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <Label htmlFor={k}>{t(label)}</Label>
      <Input id={k} value={f[k]} onChange={set(k)} aria-invalid={!!errors[k]} {...props} />
      {errors[k] && <p className="mt-1 text-sm text-destructive">{t(errors[k])}</p>}
    </div>
  );

  return (
    <AuthFrame title="Create your account" arabic="اِبْدَأ">
      <OAuthButtons next={rawNext} />
      <form onSubmit={submit} noValidate className="space-y-4">
        {serverError && <ErrorNote>{t(serverError)}</ErrorNote>}
        <div className="grid gap-4 sm:grid-cols-2">
          {field("first_name", "First name", { autoComplete: "given-name", maxLength: 60 })}
          {field("surname", "Surname", { autoComplete: "family-name", maxLength: 60 })}
        </div>
        {field("email", "Email address", { type: "email", autoComplete: "email" })}
        <div className="grid gap-4 sm:grid-cols-2">
          {field("password", "Password", { type: "password", autoComplete: "new-password" })}
          {field("confirm", "Confirm password", { type: "password", autoComplete: "new-password" })}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {field("age", "Age", { type: "number", inputMode: "numeric", min: 4, max: 120 })}
          {field("city", "City or town", { maxLength: 80 })}
        </div>
        <div>
          <Label htmlFor="country">{t("Country of origin")}</Label>
          <p className="mb-1 text-xs text-muted-foreground">{t("Where you or your family originally come from — not necessarily where you live now.")}</p>
          <Input placeholder={t("Type to search countries…")} value={countryQuery} onChange={(e) => setCountryQuery(e.target.value)} aria-label={t("Search countries")} className="mb-2" />
          <select id="country" value={f.country} onChange={set("country")} aria-invalid={!!errors.country} className="h-10 w-full rounded-md border border-input bg-card px-3 text-sm">
            <option value="">{countries.length ? t("Select a country") : t("No countries match")}</option>
            {countries.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          {errors.country && <p className="mt-1 text-sm text-destructive">{t(errors.country)}</p>}
        </div>
        <p className="text-xs text-muted-foreground">
          {t("We only collect what we need to run your lessons.")} {rich("Read our {link}.", { link: <Link to="/privacy" className="text-primary underline">{t("privacy notice")}</Link> })} {t("If you are under 13, please ask a parent or guardian to help you register.")}
        </p>
        <Button type="submit" size="lg" className="w-full" disabled={loading}>
          {loading && <Loader2 className="animate-spin" />} {t("Create account")}
        </Button>
        <p className="text-center text-sm">{t("Already have an account?")} <Link to="/login" className="font-semibold text-primary underline">{t("Log in")}</Link></p>
      </form>
    </AuthFrame>
  );
}
