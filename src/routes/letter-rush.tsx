import { createFileRoute } from "@tanstack/react-router";
import { LetterRush } from "@/components/LetterRush";

// Public page, no sign-in needed.
export const Route = createFileRoute("/letter-rush")({
  head: () => ({ meta: [
    { title: "Letter Rush — Quran From Scratch" },
    { name: "description", content: "A 60-second Arabic letter quiz with heavy letters and qalqalah letters." },
    { property: "og:title", content: "Letter Rush — Quran From Scratch" },
    { property: "og:description", content: "A 60-second Arabic letter quiz with heavy letters and qalqalah letters." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: LetterRushPage,
});
function LetterRushPage() {
  return <main className="px-4 py-10"><LetterRush /></main>;
}