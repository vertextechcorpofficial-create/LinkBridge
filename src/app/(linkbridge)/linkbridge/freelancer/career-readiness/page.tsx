import * as React from "react";
import { cookies } from "next/headers";
import { FreelancerPageHeader } from "@/components/shared/layout/FreelancerPageHeader";
import { getFreelancerProfile } from "@/modules/freelancer/freelancer-profile/services/freelancer-profile.service";
import { CareerReadinessWorkspace } from "@/modules/freelancer/career-readiness/CareerReadinessWorkspace";
import { formatAssetUrl } from "@/lib/utils";

export default async function FreelancerCareerReadinessPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("vos_sync_access_token")?.value;
  const profile = token ? await getFreelancerProfile(token) : null;

  const user = {
    name: profile ? `${profile.user_fname} ${profile.user_lname}` : "Guest",
    email: profile?.user_email || "guest@example.com",
    avatar: formatAssetUrl(profile?.profile_image_url) || "",
  };

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
      <FreelancerPageHeader label="Career Readiness" user={user} />

      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-8 bg-secondary/10">
        <div className="max-w-7xl mx-auto">
          <CareerReadinessWorkspace mode="page" />
        </div>
      </main>
    </div>
  );
}
