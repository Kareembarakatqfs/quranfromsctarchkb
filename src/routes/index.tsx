import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, PlayCircle, ClipboardCheck, TrendingUp, Youtube } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QuranHero } from "@/components/QuranHero";
import { LanguagePicker } from "@/components/LanguagePicker";
import { useAuth, useSettings, isSafeUrl } from "@/lib/auth";
import { useLanguage } from "@/components/LanguageProvider";
import titleImg from "@/assets/qfs-title.png.asset.json";
import heroVideo from "@/assets/videos/quran-pages-flip.mp4.asset.json";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Quran From Scratch — Learn to Read Arabic for the Qur'an" },
      { name: "description", content: "Structured beginner lessons on Arabic letters, vowel marks and the foundations of Qur'an reading." },
      { property: "og:title", content: "Quran From Scratch — Learn to Read Arabic for the Qur'an" },
      { property: "og:description", content: "Structured beginner lessons on Arabic letters, vowel marks and the foundations of Qur'an reading." },
    ],
  }),
  component: Home,
});

function Lantern({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 40 120" className={`pointer-events-none absolute w-8 text-gold animate-sway ${className}`} fill="none" stroke="currentColor" strokeWidth="1.5">
      <line x1="20" y1="0" x2="20" y2="50" />
      <path d="M12 50 h16 l4 10 -4 30 h-16 l-4 -30 z" fill="color-mix(in oklab, var(--gold-soft) 50%, transparent)" />
      <path d="M14 90 l6 12 6 -12" />
      <circle cx="20" cy="72" r="4" fill="currentColor" opacity="0.6" />
    </svg>
  );
}

function Home() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { data: s } = useSettings();
  const yt = s?.youtube_channel_url;
  const heading = s?.hero_heading ? t(s.hero_heading) : t("Begin Your Journey to Reading the Qur'an");
  const text = s?.hero_text ? t(s.hero_text) : t("Learn Arabic letters, vowel marks, and the foundations of Qur'an reading through simple, structured lessons designed for beginners.");

  return (
    <>
      <section className="relative overflow-hidden bg-hero">
        <video
          src={heroVideo.url}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden
          className="pointer-events-none absolute inset-0 size-full object-cover motion-reduce:hidden"
        />
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-b from-background/85 via-background/70 to-background/90" />
        <Lantern className="left-[6%] top-0 hidden md:block" />
        <Lantern className="right-[8%] top-0 h-24 hidden md:block [animation-delay:1.5s]" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 py-14 md:grid-cols-2 md:py-20">
          <div className="animate-fade-up text-center md:text-left">
            <img src={titleImg.url} alt="Quran From Scratch" className="mx-auto h-auto w-full max-w-sm md:mx-0" />
            <p className="arabic mt-4 text-2xl text-gold" lang="ar">بِسْمِ ٱللَّهِ</p>
            <h1 className="mt-3 text-4xl font-bold leading-tight sm:text-5xl">{heading}</h1>
            <p className="mt-4 text-lg text-muted-foreground">{text}</p>
            <div className="mt-6 flex justify-center md:justify-start">
              <LanguagePicker />
            </div>
            <div className="mt-6 flex flex-wrap justify-center gap-3 md:justify-start">
              <Button asChild size="lg" variant="gold">
                <Link to={user ? "/dashboard" : "/register"}>{t("Start Learning")}</Link>
              </Button>
              {isSafeUrl(yt) ? (
                <Button asChild size="lg" variant="outline">
                  <a href={yt} target="_blank" rel="noopener noreferrer"><Youtube /> {t("Watch on YouTube")}</a>
                </Button>
              ) : (
                <Button size="lg" variant="outline" disabled title={t("YouTube channel link not added yet")}><Youtube /> {t("YouTube coming soon")}</Button>
              )}
            </div>
            {!user && (
              <p className="mt-5 text-sm text-muted-foreground">
                {t("Already a student?")} <Link to="/login" className="font-semibold text-primary underline-offset-4 hover:underline">{t("Log in")}</Link>
                {" · "}
                {t("New here?")} <Link to="/register" className="font-semibold text-primary underline-offset-4 hover:underline">{t("Register")}</Link>
              </p>
            )}
          </div>
          <QuranHero />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 sm:px-6 py-16">
        <h2 className="text-center text-3xl font-bold">{t("How it works")}</h2>
        <p className="mx-auto mt-2 max-w-xl text-center text-muted-foreground">{t("One course, built step by step — from your very first letter.")}</p>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: BookOpen, t: "Structured lessons", d: "Short lessons in a clear order." },
            { icon: PlayCircle, t: "Videos & slides", d: "Watch, read and revisit any time." },
            { icon: ClipboardCheck, t: "Interactive tests", d: "Check your understanding as you go." },
            { icon: TrendingUp, t: "Track progress", d: "See what you've completed and what's next." },
          ].map((f, i) => (
            <div key={f.t} className="h-full animate-fade-up" style={{ animationDelay: `${i * 0.1}s` }}>
              <div className="flex h-full flex-col items-center rounded-t-[80px] rounded-b-2xl border border-gold/30 bg-card p-6 pt-10 text-center shadow-soft transition-transform duration-200 hover:-translate-y-1">
                <f.icon className="size-8 text-teal" />
                <h3 className="mt-3 text-xl font-bold">{t(f.t)}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{t(f.d)}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-12 text-center">
          <Button asChild variant="outline" size="lg"><Link to="/lessons">{t("Browse the lessons")}</Link></Button>
          <Button asChild variant="gold" size="lg" className="mx-2 mt-3"><Link to="/letter-rush">{t("Play Letter Rush")}</Link></Button>
        </div>
      </section>
    </>
  );
}
