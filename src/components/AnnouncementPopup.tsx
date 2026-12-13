import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { isSafeUrl } from "@/lib/auth";
import { useLanguage } from "@/components/LanguageProvider";
import { localeFor } from "@/lib/i18n";

export type Announcement = {
  id: string;
  title: string;
  message: string;
  platform: string;
  start_at: string | null;
  end_at: string | null;
  time_zone: string;
  destination_url: string | null;
  button_text: string;
  frequency: string;
  updated_at: string;
};

export function AnnouncementCard({ a, onClose }: { a: Pick<Announcement, "title" | "message" | "platform" | "start_at" | "time_zone" | "destination_url" | "button_text">; onClose: () => void }) {
  const { lang, t } = useLanguage();
  return (
    <div className="relative w-full max-w-md animate-in fade-in zoom-in-95 duration-300 rounded-t-[120px] rounded-b-3xl border-2 border-gold/70 bg-cream p-8 pt-12 text-center shadow-soft">
      <div className="absolute inset-2 rounded-t-[112px] rounded-b-2xl border border-sky pointer-events-none" aria-hidden />
      <button onClick={onClose} className="absolute right-4 top-4 rounded-full bg-card p-2 text-brown shadow hover:bg-accent" aria-label={t("Close announcement")}>
        <X className="size-4" />
      </button>
      <p className="arabic text-2xl text-gold" lang="ar">☾ ✦</p>
      {a.platform && <p className="mt-2 text-xs font-semibold uppercase tracking-widest text-teal">{a.platform}</p>}
      <h2 className="mt-1 text-3xl font-bold">{a.title}</h2>
      {a.message && <p className="mt-3 whitespace-pre-line text-muted-foreground">{a.message}</p>}
      {a.start_at && (
        <p className="mt-3 text-sm text-brown">
          {new Date(a.start_at).toLocaleString(localeFor(lang), { dateStyle: "medium", timeStyle: "short", timeZone: a.time_zone || undefined })} ({a.time_zone})
        </p>
      )}
      {isSafeUrl(a.destination_url) && (
        <Button asChild variant="gold" size="lg" className="mt-6">
          <a href={a.destination_url!} target="_blank" rel="noopener noreferrer">{a.button_text || t("Open")}</a>
        </Button>
      )}
    </div>
  );
}

export function AnnouncementPopup() {
  const { data } = useQuery({
    queryKey: ["active-announcement"],
    queryFn: async () => {
      const { data } = await supabase.from("announcements").select("*").order("updated_at", { ascending: false }).limit(1);
      return (data?.[0] as Announcement | undefined) ?? null;
    },
    staleTime: 60_000,
  });
  const [open, setOpen] = useState(false);
  const key = data ? `qfs-ann-${data.id}-${data.updated_at}` : "";

  useEffect(() => {
    if (!data) return;
    if (data.frequency === "session" && sessionStorage.getItem(key)) return;
    const t = setTimeout(() => setOpen(true), 800);
    return () => clearTimeout(t);
  }, [data, key]);

  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  const close = () => {
    setOpen(false);
    if (key) sessionStorage.setItem(key, "1");
  };

  if (!open || !data) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-brown/40 p-4 backdrop-blur-sm animate-in fade-in" role="dialog" aria-modal="true" aria-label={data.title} onClick={close}>
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md">
        <AnnouncementCard a={data} onClose={close} />
      </div>
    </div>
  );
}
