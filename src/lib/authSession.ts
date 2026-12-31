import { supabase } from '@/integrations/supabase/client';

/**
 * `supabase.auth.getSession()` waits for a token refresh and stays pending when
 * the auth endpoint is unreachable, so a guard that awaits it renders its loader
 * forever. Full-screen auth guards read the session through this bounded wrapper.
 *
 * Resolving with `null` does not delete the stored session: if the refresh lands
 * later the customer is sent straight back, so the worst case is a brief visit to
 * the sign-in screen instead of a permanent spinner.
 */
export const AUTH_SESSION_WAIT_MS = 8000;

type SessionResult = Awaited<ReturnType<typeof supabase.auth.getSession>>;

const noSession = () => ({ data: { session: null }, error: null }) as SessionResult;

// Once a read stalls, every later guard in this document answers immediately:
// the customer sees one bounded wait and then the sign-in form, not a second one.
let stalled = false;

export const getSessionBounded = async (ms: number = AUTH_SESSION_WAIT_MS): Promise<SessionResult> => {
  if (stalled) return noSession();
  let timer: number | undefined;
  const timeout = new Promise<SessionResult>((resolve) => {
    timer = window.setTimeout(() => {
      stalled = true;
      resolve(noSession());
    }, ms);
  });
  try {
    return await Promise.race([supabase.auth.getSession(), timeout]);
  } catch {
    stalled = true;
    return noSession();
  } finally {
    window.clearTimeout(timer);
  }
};
