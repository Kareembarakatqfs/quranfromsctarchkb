import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth, useIsAdmin } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import titleImg from "@/assets/qfs-title.png.asset.json";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LanguagePicker } from "@/components/LanguagePicker";
import { useLanguage } from "@/components/LanguageProvider";

const links = [
  { to: "/", label: "Home" },
  { to: "/lessons", label: "Lessons" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
] as const;

export function SiteHeader() {
  const { user } = useAuth();
  const { data: isAdmin } = useIsAdmin();
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const logout = async () => {
    await supabase.auth.signOut();
    setOpen(false);
    navigate({ to: "/" });
  };

  const linkCls = "rounded-full px-3 py-2 text-sm font-medium text-brown transition-colors hover:bg-accent";
  const activeCls = "bg-accent text-accent-foreground";

  return (
    <header className="sticky top-0 z-40 border-b border-gold/30 bg-cream/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center" aria-label={t("Quran From Scratch home")}>
          <img src={titleImg.url} alt="Quran From Scratch" className="h-7 w-auto sm:h-8" />
        </Link>
        <nav className="hidden items-center gap-1 md:flex" aria-label={t("Main")}>
          {links.map((l) => (
            <Link key={l.to} to={l.to} className={linkCls} activeProps={{ className: activeCls }} activeOptions={{ exact: l.to === "/" }}>
              {t(l.label)}
            </Link>
          ))}
          {isAdmin && (
            <Link to="/admin" className={linkCls} activeProps={{ className: activeCls }}>{t("Admin")}</Link>
          )}
        </nav>
        <div className="flex items-center gap-2">
          <LanguagePicker className="hidden md:inline-flex" />
          <ThemeToggle />
          <div className="hidden items-center gap-2 md:flex">
          {user ? (
            <>
              <Button asChild size="sm"><Link to="/dashboard">{t("Dashboard")}</Link></Button>
              <Button size="sm" variant="ghost" onClick={logout}>{t("Log out")}</Button>
            </>
          ) : (
            <>
              <Button asChild size="sm" variant="outline"><Link to="/login">{t("Log In")}</Link></Button>
              <Button asChild size="sm" variant="gold"><Link to="/register">{t("Register")}</Link></Button>
            </>
          )}
          </div>
        <button
          className="rounded-full p-2 text-brown md:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-label={open ? t("Close menu") : t("Open menu")}
          aria-expanded={open}
        >
          {open ? <X className="size-6" /> : <Menu className="size-6" />}
        </button>
        </div>
      </div>
      {open && (
        <nav className="animate-fade-up border-t border-gold/30 bg-cream px-4 py-4 md:hidden" aria-label={t("Mobile")}>
          <div className="flex flex-col gap-1">
            <LanguagePicker className="mb-2 self-start" />
            {links.map((l) => (
              <Link key={l.to} to={l.to} onClick={() => setOpen(false)} className={`${linkCls} py-3 text-base`} activeProps={{ className: activeCls }} activeOptions={{ exact: l.to === "/" }}>
                {t(l.label)}
              </Link>
            ))}
            {isAdmin && <Link to="/admin" onClick={() => setOpen(false)} className={`${linkCls} py-3 text-base`}>{t("Admin")}</Link>}
            <div className="mt-3 flex gap-2">
              {user ? (
                <>
                  <Button asChild className="flex-1"><Link to="/dashboard" onClick={() => setOpen(false)}>{t("Dashboard")}</Link></Button>
                  <Button variant="outline" className="flex-1" onClick={logout}>{t("Log out")}</Button>
                </>
              ) : (
                <>
                  <Button asChild variant="outline" className="flex-1"><Link to="/login" onClick={() => setOpen(false)}>{t("Log In")}</Link></Button>
                  <Button asChild variant="gold" className="flex-1"><Link to="/register" onClick={() => setOpen(false)}>{t("Register")}</Link></Button>
                </>
              )}
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}

export function SiteFooter() {
  const { t } = useLanguage();
  return (
    <footer className="relative mt-20 border-t border-gold/30 bg-cream">
      <Mosques />
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 sm:px-6 py-10 text-center text-sm text-muted-foreground">
        <img src={titleImg.url} alt="Quran From Scratch" className="h-7 w-auto opacity-90" />
        <p className="arabic text-xl text-brown" lang="ar">اقرأ</p>
        <nav className="flex flex-wrap justify-center gap-4" aria-label={t("Footer")}>
          <Link to="/lessons" className="hover:text-brown">{t("Lessons")}</Link>
          <Link to="/about" className="hover:text-brown">{t("About")}</Link>
          <Link to="/contact" className="hover:text-brown">{t("Contact")}</Link>
          <Link to="/privacy" className="hover:text-brown">{t("Privacy notice")}</Link>
        </nav>
        <p>© {new Date().getFullYear()} Quran From Scratch</p>
      </div>
    </footer>
  );
}

function Mosques() {
  return (
    <svg aria-hidden className="absolute inset-x-0 -top-10 h-10 w-full text-gold/20" viewBox="0 0 1200 40" preserveAspectRatio="none" fill="currentColor">
      <path d="M0 40 V30 H80 Q100 10 120 30 H200 V18 h4 V30 H300 Q340 0 380 30 H420 V12 h4 V30 H560 Q600 -6 640 30 H760 V14 h4 V30 H820 Q860 4 900 30 H1000 V20 h4 V30 H1080 Q1110 12 1140 30 H1200 V40 Z" />
    </svg>
  );
}
