import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { PortalPageHeader } from "@/components/shared/layout/PortalPageHeader";
import { isDevAuthBypassEnabled } from "@/lib/dev-auth-bypass";
import {
    authenticateAccessTokenDetailed,
    isAdministratorSession,
} from "@/lib/authenticated-session";

async function verifyAdminRole(): Promise<boolean> {
    if (isDevAuthBypassEnabled()) {
        return true;
    }
    const cookieStore = await cookies();
    const token = cookieStore.get("vos_sync_access_token")?.value;
    if (!token) return false;

    const outcome = await authenticateAccessTokenDetailed(token);
    if (outcome.status !== "authenticated") return false;
    return isAdministratorSession(outcome.session);
}

export default async function AdminPortalLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const isAdmin = await verifyAdminRole();

    if (!isAdmin) {
        redirect("/main-dashboard");
    }

    return (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
            <PortalPageHeader />

            {children}
        </div>
    );
}
