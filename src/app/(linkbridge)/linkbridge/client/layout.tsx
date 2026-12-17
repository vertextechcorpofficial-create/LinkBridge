import * as React from "react";
import { canReadClientPortal } from "@/lib/authenticated-session";
import { requirePortalAccess } from "@/lib/portal-layout-guard";

export default async function ClientPortalLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    await requirePortalAccess(canReadClientPortal);

    return <>{children}</>;
}
