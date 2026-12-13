import { createClient } from "@supabase/supabase-js";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { Database } from "@/integrations/supabase/types";
import qrPointer from "@/assets/lesson/qr.png.asset.json";
import { pdfFooterLines } from "@/lib/slidesPdf";
import { isLangCode, tr, type LangCode } from "@/lib/lessonLanguages";

const MM = 72 / 25.4;

/** Helvetica covers WinAnsi only; replace anything else so drawText never throws. Scripts outside that
 * (Arabic, Bengali, Chinese, ...) fall back to "?" on the page itself \u2014 the same safety net already
 * applied to any non-Latin text here \u2014 but the PDF's own title metadata (read by file browsers and PDF
 * viewers, not drawn with this font) keeps the full translated text. */
const ansi = (s: string) => s.replace(/[^\x20-\x7E\u00A0-\u00FF\u00B7\u2013\u2014\u2026]/g, "?");

export async function buildSlidesPdf(o: { token: string; origin: string; lessonId: string; images: string[]; timeZone?: string; lang?: string }): Promise<Response> {
  const lang: LangCode = isLangCode(o.lang) ? o.lang : "en";
  const url = process.env["SUPABASE_URL"]!;
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  const db = createClient<Database>(url, key, {
    global: { headers: { Authorization: `Bearer ${o.token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: u, error: ue } = await db.auth.getUser(o.token);
  if (ue || !u.user) return new Response("Unauthorized", { status: 401 });
  const user = u.user;

  // RLS decides whether this student can view the lesson (published, or admin).
  const { data: lesson } = await db.from("lessons").select("id,title,slide_deck").eq("id", o.lessonId).maybeSingle();
  const deck = lesson?.slide_deck as { slides?: unknown[] } | null | undefined;
  if (!lesson || !deck?.slides?.length) return new Response("Not found", { status: 404 });
  if (o.images.length !== deck.slides.length) return new Response("Bad request", { status: 400 });

  const { data: prof } = await db.from("profiles").select("first_name,surname").eq("id", user.id).maybeSingle();
  const { error: logErr } = await db.from("slide_downloads").insert({ user_id: user.id, lesson_id: lesson.id });
  if (logErr) return new Response("Forbidden", { status: 403 });

  let tz = "UTC";
  try { if (o.timeZone) { new Intl.DateTimeFormat("en-GB", { timeZone: o.timeZone }); tz = o.timeZone; } } catch { /* keep UTC */ }
  const [line1, line2] = pdfFooterLines({ first: prof?.first_name ?? "", surname: prof?.surname ?? "", email: user.email ?? "", at: new Date(), timeZone: tz });

  const title = tr(lesson.title, lang);
  const pdf = await PDFDocument.create();
  pdf.setTitle(title);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let qr = null;
  try {
    const r = await fetch(new URL((qrPointer as { url: string }).url, o.origin));
    if (r.ok) qr = await pdf.embedPng(new Uint8Array(await r.arrayBuffer()));
  } catch { /* QR optional */ }

  const W = 297 * MM, H = 210 * MM, M = 10 * MM;
  const brown = rgb(0.29, 0.2, 0.13);
  const qrSize = 24 * MM;
  const footerH = qrSize + 4 * MM;
  const headerH = 10 * MM;
  const n = o.images.length;

  for (let i = 0; i < n; i++) {
    const page = pdf.addPage([W, H]);
    page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb(1, 1, 1) });
    const top = H - M;
    page.drawText(ansi(title), { x: M, y: top - 12, size: 13, font: bold, color: brown });
    const sx = `Slide ${i + 1} of ${n}`;
    page.drawText(sx, { x: W - M - font.widthOfTextAtSize(sx, 11), y: top - 12, size: 11, font, color: brown });

    const bytes = Uint8Array.from(atob(o.images[i]!.split(",")[1] ?? ""), (c) => c.charCodeAt(0));
    const img = await pdf.embedJpg(bytes);
    const availW = W - 2 * M, availH = H - 2 * M - headerH - footerH;
    const scale = Math.min(availW / img.width, availH / img.height);
    const iw = img.width * scale, ih = img.height * scale;
    page.drawImage(img, { x: (W - iw) / 2, y: M + footerH + (availH - ih) / 2, width: iw, height: ih });

    page.drawText(line1, { x: M, y: M + 10, size: 8.5, font: bold, color: brown, maxWidth: W - 2 * M - qrSize - 6 * MM });
    page.drawText(ansi(line2), { x: M, y: M, size: 8, font, color: brown, maxWidth: W - 2 * M - qrSize - 6 * MM });
    if (qr) {
      page.drawRectangle({ x: W - M - qrSize, y: M - 2, width: qrSize, height: qrSize, color: rgb(1, 1, 1) });
      page.drawImage(qr, { x: W - M - qrSize + 1.5 * MM, y: M - 2 + 1.5 * MM, width: qrSize - 3 * MM, height: qrSize - 3 * MM });
    }
  }
  const out = await pdf.save();
  return new Response(out.buffer as ArrayBuffer, {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": 'attachment; filename="slides.pdf"', "Cache-Control": "no-store" },
  });
}
