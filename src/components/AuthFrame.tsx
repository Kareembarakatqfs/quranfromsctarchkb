import { Card } from "@/components/PageShell";
import { useLanguage } from "@/components/LanguageProvider";

export function AuthFrame({ title, arabic, children }: { title: string; arabic: string; children: React.ReactNode }) {
  const { t } = useLanguage();
  return (
    <div className="bg-hero px-4 py-12">
      <div className="mx-auto max-w-lg animate-fade-up">
        <div className="text-center">
          <p className="arabic text-3xl text-gold" lang="ar">{arabic}</p>
          <h1 className="mt-1 text-4xl font-bold">{t(title)}</h1>
        </div>
        <Card className="mt-6 rounded-t-[60px] pt-10">{children}</Card>
      </div>
    </div>
  );
}
