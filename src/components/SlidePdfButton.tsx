import { useState } from "react";
import { createPortal } from "react-dom";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { StaticSlides } from "@/components/LessonPlayer";
import { useLanguage } from "@/components/LanguageProvider";
import type { Deck } from "@/lib/slideDeck";

const EXPORT_W = 1600;

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Renders every slide off-screen, flattens each to a JPEG and asks the server to build the stamped PDF. */
export function SlidePdfButton({ deck, lessonId, title }: { deck: Deck; lessonId: string; title: string }) {
  const { t, lang } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [host, setHost] = useState<HTMLDivElement | null>(null);

  const run = async () => {
    setBusy(true);
    const el = document.createElement("div");
    el.setAttribute("aria-hidden", "true");
    el.style.cssText = `position:fixed;left:-20000px;top:0;width:${EXPORT_W}px;pointer-events:none;`;
    document.body.appendChild(el);
    setHost(el);
    try {
      const { toJpeg } = await import("html-to-image");
      await new Promise((r) => setTimeout(r, 50));
      const nodes = Array.from(el.querySelectorAll<HTMLElement>("[data-slide-export]"));
      if (nodes.length !== deck.slides.length) throw new Error("render");
      await Promise.all(Array.from(el.querySelectorAll("img")).map((i) => i.decode().catch(() => {})));
      await document.fonts.ready;
      const images: string[] = [];
      for (const n of nodes) images.push(await toJpeg(n, { quality: 0.85, pixelRatio: 1, cacheBust: false, backgroundColor: "#f8f3e6" }));
      const { data: s } = await supabase.auth.getSession();
      const res = await fetch("/api/slides-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${s.session?.access_token ?? ""}` },
        body: JSON.stringify({ lessonId, images, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, lang }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      const safe = title.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-") || "slides";
      downloadBlob(blob, `${safe}-slides.pdf`);
    } catch {
      toast.error(t("The slides PDF could not be made. Please try again."));
    } finally {
      setHost(null);
      el.remove();
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" onClick={run} disabled={busy} aria-busy={busy}
        className="inline-flex min-h-9 items-center gap-1 rounded-full border border-gold/60 bg-card px-3 py-2 text-sm font-semibold text-brown hover:bg-accent disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-ring">
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
        {busy ? t("Making PDF…") : t("Download slides (PDF)")}
      </button>
      {host && createPortal(<StaticSlides deck={deck} width={EXPORT_W} />, host)}
    </>
  );
}
