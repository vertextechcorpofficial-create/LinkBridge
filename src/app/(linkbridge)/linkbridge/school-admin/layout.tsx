import * as React from "react";
import { canReadSchoolAdminPortal } from "@/lib/authenticated-session";
import { requirePortalAccess } from "@/lib/portal-layout-guard";

export default async function SchoolAdminLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    await requirePortalAccess(canReadSchoolAdminPortal);

    return (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
            {children}
        </div>
    );
}
