import { useState } from "react";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/components/LanguageProvider";
import { oauthRedirectTo } from "@/lib/oauth-return-path";

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.52 12.27c0-.82-.07-1.6-.2-2.36H12v4.47h6.47c-.28 1.5-1.13 2.77-2.42 3.62v3h3.91c2.29-2.11 3.56-5.21 3.56-8.73z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.08 7.95-2.92l-3.91-3c-1.08.73-2.47 1.17-4.04 1.17-3.11 0-5.74-2.1-6.68-4.92H1.28v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.32 14.33A7.2 7.2 0 014.94 12c0-.81.14-1.6.38-2.33V6.58H1.28A11.96 11.96 0 000 12c0 1.93.46 3.76 1.28 5.42l4.04-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.6 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.28 6.58l4.04 3.09C6.26 6.85 8.89 4.75 12 4.75z" />
    </svg>
  );
}

function AppleMark() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M16.37 1.43c0 1.14-.46 2.26-1.2 3.08-.8.88-2.1 1.56-3.17 1.47-.15-1.11.44-2.29 1.17-3.05.82-.87 2.21-1.52 3.2-1.5zM20.86 17.14c-.5 1.18-.74 1.71-1.4 2.76-.92 1.47-2.22 3.31-3.84 3.33-1.44.02-1.81-.94-3.76-.93-1.95.01-2.35.95-3.79.93-1.62-.02-2.86-1.67-3.78-3.14C2.37 17.1 1.64 13.1 3.2 10.39c.96-1.6 2.46-2.56 4.02-2.59 1.47-.03 2.26.98 3.73.98 1.46 0 1.98-.98 3.73-.95 1.26.03 2.68.63 3.74 1.68-3.3 1.98-2.76 6.68.44 7.63z" />
    </svg>
  );
}

/** Continue with Google or Apple using Supabase OAuth. */
export function OAuthButtons({ next }: { next?: string }) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState<"google" | "apple" | null>(null);
  const [err, setErr] = useState("");

  async function go(provider: "google" | "apple") {
    setErr("");
    setBusy(provider);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: oauthRedirectTo(next) },
      });
      if (error) {
        setErr(error.message);
        setBusy(null);
      }
      // On success, Supabase redirects the browser to the provider.
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Could not start sign-in. Please try again.");
      setBusy(null);
    }
  }

  return (
    <div className="space-y-3">
      {err && <p className="text-sm text-destructive" role="alert">{t(err)}</p>}
      <Button type="button" variant="outline" size="lg" className="w-full" disabled={busy !== null} onClick={() => void go("google")}>
        {busy === "google" ? <Loader2 className="animate-spin" /> : <GoogleMark />} {t("Continue with Google")}
      </Button>
      <Button type="button" variant="outline" size="lg" className="w-full" disabled={busy !== null} onClick={() => void go("apple")}>
        {busy === "apple" ? <Loader2 className="animate-spin" /> : <AppleMark />} {t("Continue with Apple")}
      </Button>
      <div className="flex items-center gap-3 py-1 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" aria-hidden="true" />
        {t("or")}
        <span className="h-px flex-1 bg-border" aria-hidden="true" />
      </div>
    </div>
  );
}
