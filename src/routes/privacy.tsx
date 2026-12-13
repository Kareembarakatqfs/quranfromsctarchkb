import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader, Card } from "@/components/PageShell";
import { useLanguage } from "@/components/LanguageProvider";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Notice — Quran From Scratch" },
      { name: "description", content: "How Quran From Scratch collects, uses and protects student information." },
      { property: "og:title", content: "Privacy Notice — Quran From Scratch" },
      { property: "og:description", content: "How Quran From Scratch collects, uses and protects student information." },
    ],
  }),
  component: Privacy,
});

function Privacy() {
  const { t, rich } = useLanguage();
  const sections = [
    ["What we collect", "When you register we collect your first name, surname, email address, age, city or town, and country of origin (where you or your family originally come from). We also store your lesson progress and test results. We do not collect ethnicity, phone numbers or postcodes."],
    ["Why we collect it", "Your name personalises your dashboard. Your email lets you sign in, verify your account and reset your password. Age, city and country of origin help us understand who is learning so we can improve the lessons. Progress and test results let you continue where you stopped."],
    ["How it is used and protected", "Your password is never stored in plain text. Your information is stored securely and protected by access rules so that each student can only see their own profile, progress and results. We never sell your data or show it publicly, and there is no public list of students."],
    ["Who can access it", "Only you, and authorised administrators of Quran From Scratch who need it to run the course, can access your account information."],
    ["Students under 18", "If you are under 18, please make sure a parent or guardian knows you are using this website. If you are under 13, a parent or guardian should create or approve your account. We only collect what is needed for learning."],
    ["How long we keep it", "We keep your account and learning records while your account is active. If you ask us to delete your account, we delete your profile, progress and results."],
    ["Your rights and deleting your account", "Under UK data protection law you can ask to see, correct or delete your information. To request deletion, send a message through the Contact page using the email address on your account."],
  ];
  return (
    <>
      <PageHeader title="Privacy Notice">
        <p>{t("Plain-English information about how your account information is used.")}</p>
      </PageHeader>
      <div className="mx-auto max-w-3xl space-y-4 px-4 sm:px-6 py-12">
        {sections.map(([h, body]) => (
          <Card key={h}>
            <h2 className="text-2xl font-bold">{t(h)}</h2>
            <p className="mt-2 leading-relaxed">{t(body)}</p>
          </Card>
        ))}
        <p className="text-center text-sm text-muted-foreground">
          {rich("Questions? {link}.", { link: <Link to="/contact" className="text-primary underline">{t("Contact us")}</Link> })}
        </p>
      </div>
    </>
  );
}
