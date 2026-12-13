import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/login" });
    // Google/Apple sign-in skips the registration form, so those accounts start with
    // no age on file. Send them to fill in the same details the form would have
    // collected (including the under-13 notice) before they reach any lesson or test.
    if (location.pathname !== "/account") {
      const { data: profile } = await supabase.from("profiles").select("age").eq("id", data.user.id).maybeSingle();
      if (!profile || profile.age === null) throw redirect({ to: "/account" });
    }
  },
  component: () => <Outlet />,
});
