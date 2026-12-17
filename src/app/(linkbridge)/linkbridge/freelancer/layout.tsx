import * as React from "react";
import { FreelancerProfileProvider } from "@/modules/freelancer/freelancer-profile/providers/FreelancerProfileProvider";
import { canReadFreelancerPortal } from "@/lib/authenticated-session";
import { requirePortalAccess } from "@/lib/portal-layout-guard";

export default async function FreelancerLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    await requirePortalAccess(canReadFreelancerPortal);

    return (
        <FreelancerProfileProvider>
            {children}
        </FreelancerProfileProvider>
    );
}
