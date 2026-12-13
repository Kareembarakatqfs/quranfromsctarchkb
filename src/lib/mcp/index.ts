import { auth, defineMcp } from "@lovable.dev/mcp-js";
import listLessons from "./tools/list-lessons";
import getMyProgress from "./tools/get-my-progress";
import listMyTestResults from "./tools/list-my-test-results";

// Vite inlines the stable ref; the published SUPABASE_URL may be a proxy.
const projectRef = import.meta.env["VITE_SUPABASE_PROJECT_ID"] ?? "project-ref-unset";

export default defineMcp({
  name: "quranfromsctarch",
  title: "QuranFromSctarch",
  version: "0.1.0",
  instructions: "Tools for Quran From Scratch students: browse published lessons, check your lesson progress and review your test scores.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [listLessons, getMyProgress, listMyTestResults],
});
