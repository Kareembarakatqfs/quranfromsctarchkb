import artwork from "@/assets/quran-artwork.webp.asset.json";
import { useLanguage } from "@/components/LanguageProvider";

const floaters = [
  { text: "اقرأ", ar: true, cls: "left-[4%] top-[8%] text-3xl", delay: "0s" },
  { text: "القرآن الكريم", ar: true, cls: "right-[2%] top-[14%] text-2xl", delay: "1.2s" },
  { text: "Learn Arabic", ar: false, cls: "left-[0%] bottom-[22%] text-sm", delay: "0.6s" },
  { text: "Begin Your Journey", ar: false, cls: "right-[0%] bottom-[30%] text-sm", delay: "2s" },
  { text: "One Lesson at a Time", ar: false, cls: "left-[24%] -bottom-2 text-sm", delay: "1.6s" },
];

const particles = Array.from({ length: 14 }, (_, i) => ({
  left: `${(i * 37) % 100}%`,
  top: `${(i * 53) % 90}%`,
  delay: `${(i * 0.45) % 4}s`,
  size: i % 3 === 0 ? 6 : 4,
}));

export function QuranHero() {
  const { t } = useLanguage();
  return (
    <div className="lesson-slide-theme relative mx-auto w-full max-w-xl" aria-hidden="false">
      <div className="pointer-events-none absolute inset-[10%] rounded-full bg-gold-soft/60 blur-3xl animate-glow" aria-hidden />
      <div className="relative animate-float-gentle">
        <div className="overflow-hidden rounded-t-[999px] rounded-b-3xl gold-frame bg-card p-2">
          <img
            src={artwork.url}
            alt={t("An open Qur'an resting on a carved wooden stand beneath a crescent and star")}
            width={1375}
            height={768}
            className="hero-art aspect-[4/3] w-full rounded-t-[999px] rounded-b-2xl object-cover object-center"
            fetchPriority="high"
          />
        </div>
      </div>
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        {particles.map((p, i) => (
          <span
            key={i}
            className="absolute rounded-full bg-gold animate-twinkle"
            style={{ left: p.left, top: p.top, width: p.size, height: p.size, animationDelay: p.delay }}
          />
        ))}
      </div>
      <div className="pointer-events-none absolute inset-0 hidden lg:block" aria-hidden>
        {floaters.map((f) => (
          <span
            key={f.text}
            lang={f.ar ? "ar" : undefined}
            dir={f.ar ? "rtl" : undefined}
            className={`absolute rounded-full border border-gold/40 bg-card/85 px-3 py-1 text-brown shadow-soft backdrop-blur animate-drift ${f.ar ? "arabic" : "font-medium"} ${f.cls}`}
            style={{ animationDelay: f.delay }}
          >
            {f.ar ? f.text : t(f.text)}
          </span>
        ))}
      </div>
    </div>
  );
}
