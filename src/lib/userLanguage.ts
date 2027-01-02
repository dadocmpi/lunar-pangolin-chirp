import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";

// Persist the app language to the signed-in user's `user_metadata.language`
// so server-side transactional emails (activation, KYC, payment) can follow
// the customer's language. The app language switcher lives in the shared
// Navbar; this module keeps it in sync with Auth metadata, mirroring the
// existing localStorage-only preference for signed-out visitors.

function baseCode(lng: string | undefined | null): string {
  const value = (lng ?? "").trim().toLowerCase();
  return value.split(/[-_]/)[0] || "en";
}

export async function syncUserLanguage(lng: string | undefined | null): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const code = baseCode(lng);
  try {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) return;
    const current = (user.user_metadata as Record<string, unknown> | undefined)?.language;
    if (typeof current === "string" && current.toLowerCase() === code) return;
    const { error } = await supabase.auth.updateUser({ data: { language: code } });
    if (error) console.debug("language sync skipped", error.message);
  } catch {
    // Non-blocking: email localization must never break the UI.
  }
}

interface I18nLike {
  language?: string;
  on: (event: string, listener: (lng: string) => void) => void;
}

export function initUserLanguageSync(instance: I18nLike): void {
  instance.on("languageChanged", (lng) => {
    void syncUserLanguage(lng);
  });
  if (!isSupabaseConfigured()) return;
  try {
    supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session?.user) {
        void syncUserLanguage(instance.language);
      }
    });
  } catch {
    // Non-blocking.
  }
}