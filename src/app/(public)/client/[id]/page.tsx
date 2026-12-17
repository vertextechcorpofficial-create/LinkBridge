import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { authenticateCookieSession } from "@/lib/authenticated-session";
import { getPublicClientProfile } from "@/modules/public/public-profile/services/public-profile.service";
import { PublicClientProfileRender } from "@/modules/public/public-profile/components/PublicClientProfileRender";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

async function loadProfile(rawId: string) {
  const userId = Number(rawId);
  if (!Number.isSafeInteger(userId) || userId <= 0) return null;
  const session = await authenticateCookieSession().catch(() => null);
  const callerUserId = session?.userId ? Number(session.userId) : undefined;
  return getPublicClientProfile(userId, callerUserId);
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const profile = await loadProfile(id);

  if (!profile) {
    return { title: "Client Profile Not Found | LinkBridge" };
  }

  const displayName =
    profile.company?.company_name || `${profile.user_fname} ${profile.user_lname}`.trim();
  return {
    title: `${displayName} | LinkBridge`,
    description: profile.company?.company_description
      ? profile.company.company_description.slice(0, 155)
      : `View ${displayName}'s employer profile on LinkBridge.`,
  };
}

export default async function PublicClientProfileRoute({ params }: PageProps) {
  const { id } = await params;
  const profile = await loadProfile(id);

  if (!profile) {
    notFound();
  }

  return (
    <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-10">
      <PublicClientProfileRender profile={profile} />
    </div>
  );
}
