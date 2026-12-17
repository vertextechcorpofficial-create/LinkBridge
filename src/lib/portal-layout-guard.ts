import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isDevAuthBypassEnabled } from "@/lib/dev-auth-bypass";
import {
  authenticateAccessTokenDetailed,
  getRoleDashboardPath,
  type AuthenticatedSession,
} from "@/lib/authenticated-session";

const COOKIE_NAME = "vos_sync_access_token";

/**
 * Defense-in-depth server-side guard for portal layouts.
 * Unauthenticated or denied sessions redirect to /login; authenticated users
 * whose role cannot access the portal redirect to their own role dashboard.
 */
export async function requirePortalAccess(
  isAllowed: (session: AuthenticatedSession) => boolean,
): Promise<void> {
  if (isDevAuthBypassEnabled()) {
    return;
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) {
    redirect("/login");
  }

  const outcome = await authenticateAccessTokenDetailed(token);
  if (outcome.status !== "authenticated") {
    redirect("/login");
  }

  if (!isAllowed(outcome.session)) {
    redirect(getRoleDashboardPath(outcome.session));
  }
}
