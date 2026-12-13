import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader, Card } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import { useSettings } from "@/lib/auth";
import { useLanguage } from "@/components/LanguageProvider";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About — Quran From Scratch" },
      { name: "description", content: "Why Quran From Scratch exists and how it helps beginners read Arabic for the Qur'an." },
      { property: "og:title", content: "About — Quran From Scratch" },
      { property: "og:description", content: "Why Quran From Scratch exists and how it helps beginners read Arabic for the Qur'an." },
    ],
  }),
  component: About,
});

function About() {
  const { t } = useLanguage();
  const { data: s } = useSettings();
  const text = s?.about_text ?? "";
  return (
    <>
      <PageHeader eyebrow="عَنَّا" title="About Quran From Scratch" />
      <div className="mx-auto max-w-3xl px-4 sm:px-6 py-12">
        <Card className="space-y-4 text-lg leading-relaxed">
          {text.split(/\n\n+/).map((p, i) => <p key={i}>{t(p)}</p>)}
        </Card>
        <div className="mt-8 text-center">
          <Button asChild variant="gold" size="lg"><Link to="/lessons">{t("See the lessons")}</Link></Button>
        </div>
      </div>
    </>
  );
}
