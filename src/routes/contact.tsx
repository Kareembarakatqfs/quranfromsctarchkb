import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Loader2, CheckCircle2 } from "lucide-react";
import { PageHeader, Card, ErrorNote } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useSettings } from "@/lib/auth";
import { useLanguage } from "@/components/LanguageProvider";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact — Quran From Scratch" },
      { name: "description", content: "Send a message to the Quran From Scratch team." },
      { property: "og:title", content: "Contact — Quran From Scratch" },
      { property: "og:description", content: "Send a message to the Quran From Scratch team." },
    ],
  }),
  component: Contact,
});

const emailRe = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function Contact() {
  const { t } = useLanguage();
  const { data: s } = useSettings();
  const [form, setForm] = useState({ name: "", email: "", message: "", website: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [serverError, setServerError] = useState("");
  const [startedAt] = useState(() => Date.now());

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!form.name.trim()) er.name = "Please enter your name.";
    if (!emailRe.test(form.email.trim())) er.email = "Please enter a valid email address.";
    if (form.message.trim().length < 5) er.message = "Please write a slightly longer message.";
    if (form.message.length > 3000) er.message = "Please keep your message under 3000 characters.";
    setErrors(er);
    if (Object.keys(er).length) return;
    // simple bot traps: hidden field and too-fast submission
    if (form.website || Date.now() - startedAt < 2500) { setStatus("sent"); return; }
    setStatus("sending");
    setServerError("");
    const { error } = await supabase.from("contact_messages").insert({
      name: form.name.trim().slice(0, 100),
      email: form.email.trim().slice(0, 255),
      message: form.message.trim(),
    });
    if (error) {
      setStatus("idle");
      setServerError(error.message.includes("Too many") ? "Too many messages. Please try again later." : "Your message could not be sent. Please try again.");
      return;
    }
    setStatus("sent");
  };

  return (
    <>
      <PageHeader eyebrow="تَوَاصَل" title="Contact us">
        <p>{s?.contact_intro ? t(s.contact_intro) : null}</p>
      </PageHeader>
      <div className="mx-auto max-w-xl px-4 sm:px-6 py-12">
        <Card>
          {status === "sent" ? (
            <div className="py-8 text-center" role="status">
              <CheckCircle2 className="mx-auto size-10 text-success" />
              <h2 className="mt-3 text-2xl font-bold">{t("Message received")}</h2>
              <p className="mt-2 text-muted-foreground">{t("Thank you. Your message has been saved and will be read by the team.")}</p>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="space-y-4">
              {serverError && <ErrorNote>{t(serverError)}</ErrorNote>}
              <div>
                <Label htmlFor="name">{t("Name")}</Label>
                <Input id="name" value={form.name} maxLength={100} onChange={(e) => setForm({ ...form, name: e.target.value })} aria-invalid={!!errors.name} />
                {errors.name && <p className="mt-1 text-sm text-destructive">{t(errors.name)}</p>}
              </div>
              <div>
                <Label htmlFor="email">{t("Email")}</Label>
                <Input id="email" type="email" value={form.email} maxLength={255} onChange={(e) => setForm({ ...form, email: e.target.value })} aria-invalid={!!errors.email} />
                {errors.email && <p className="mt-1 text-sm text-destructive">{t(errors.email)}</p>}
              </div>
              <div>
                <Label htmlFor="message">{t("Message")}</Label>
                <Textarea id="message" rows={6} value={form.message} maxLength={3000} onChange={(e) => setForm({ ...form, message: e.target.value })} aria-invalid={!!errors.message} />
                {errors.message && <p className="mt-1 text-sm text-destructive">{t(errors.message)}</p>}
              </div>
              <div className="hidden" aria-hidden>
                <label>Website<input tabIndex={-1} autoComplete="off" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} /></label>
              </div>
              <Button type="submit" className="w-full" size="lg" disabled={status === "sending"}>
                {status === "sending" && <Loader2 className="animate-spin" />} {t("Send message")}
              </Button>
            </form>
          )}
        </Card>
      </div>
    </>
  );
}
