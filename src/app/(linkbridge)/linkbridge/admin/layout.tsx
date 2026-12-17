import * as React from "react";
import { PortalPageHeader } from "@/components/shared/layout/PortalPageHeader";
import { isAdministratorSession } from "@/lib/authenticated-session";
import { requirePortalAccess } from "@/lib/portal-layout-guard";

export default async function AdminPortalLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    await requirePortalAccess(isAdministratorSession);

    return (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
            <PortalPageHeader />

            {children}
        </div>
    );
}
