import { createFileRoute } from "@tanstack/react-router";
import { LiveConversation } from "@/components/LiveConversation";
import { useLanguage } from "@/components/LanguageProvider";

export const Route = createFileRoute("/_authenticated/live-practice")({
  head: () => ({ meta: [{ title: "Live Practice — Quran From Scratch" }, { name: "robots", content: "noindex" }] }),
  component: LivePracticePage,
});

function LivePracticePage() {
  const { t } = useLanguage();
  return (
    <div className="bg-hero">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10">
        <div className="animate-fade-up text-center">
          <p className="arabic text-2xl text-gold" lang="ar">تَكَلَّمْ مَعِي</p>
          <h1 className="text-4xl font-bold">{t("Live Practice")}</h1>
          <p className="mx-auto mt-2 max-w-xl text-muted-foreground">
            {t("Have a spoken conversation with your AI tutor. Ask a question or read a letter aloud, and listen to the reply.")}
          </p>
        </div>
        <div className="mt-8">
          <LiveConversation />
        </div>
      </div>
    </div>
  );
}
