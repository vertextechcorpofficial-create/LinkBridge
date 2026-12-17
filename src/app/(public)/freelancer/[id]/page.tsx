import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { authenticateCookieSession } from "@/lib/authenticated-session";
import { getPublicFreelancerProfile } from "@/modules/public/public-profile/services/public-profile.service";
import { PublicProfileRender } from "@/modules/public/public-profile/components/PublicProfileRender";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

async function loadProfile(rawId: string) {
  const userId = Number(rawId);
  if (!Number.isSafeInteger(userId) || userId <= 0) return null;
  const session = await authenticateCookieSession().catch(() => null);
  const callerRole = session?.roleId ?? 0;
  const callerUserId = session?.userId ? Number(session.userId) : undefined;
  return getPublicFreelancerProfile(userId, callerRole, callerUserId);
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const profile = await loadProfile(id);

  if (!profile) {
    return { title: "Profile Not Found | LinkBridge" };
  }

  const fullName = `${profile.user_fname} ${profile.user_lname}`.trim();
  const headline = profile.headline ? ` — ${profile.headline}` : "";
  return {
    title: `${fullName}${headline} | LinkBridge`,
    description: profile.bio
      ? profile.bio.slice(0, 155)
      : `View ${fullName}'s professional profile, skills, and experience on LinkBridge.`,
  };
}

export default async function PublicFreelancerProfileRoute({ params }: PageProps) {
  const { id } = await params;
  const profile = await loadProfile(id);

  if (!profile) {
    notFound();
  }

  return (
    <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-10">
      <PublicProfileRender profile={profile} />
    </div>
  );
}
