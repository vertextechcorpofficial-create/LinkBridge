import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { authenticateCookieSession } from "@/lib/authenticated-session";
import { getPublicSchoolAdminProfile } from "@/modules/public/public-profile/services/public-profile.service";
import { PublicSchoolAdminProfileRender } from "@/modules/public/public-profile/components/PublicSchoolAdminProfileRender";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
}

async function loadProfile(rawId: string) {
  const userId = Number(rawId);
  if (!Number.isSafeInteger(userId) || userId <= 0) return null;
  const session = await authenticateCookieSession().catch(() => null);
  const callerUserId = session?.userId ? Number(session.userId) : undefined;
  return getPublicSchoolAdminProfile(userId, callerUserId);
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const profile = await loadProfile(id);

  if (!profile) {
    return { title: "School Profile Not Found | LinkBridge" };
  }

  const schoolName =
    profile.school_name || `${profile.user_fname} ${profile.user_lname}`.trim();
  return {
    title: `${schoolName} | LinkBridge`,
    description: profile.school_description
      ? profile.school_description.slice(0, 155)
      : `View ${schoolName}'s institution profile and programs on LinkBridge.`,
  };
}

export default async function PublicSchoolAdminProfileRoute({ params }: PageProps) {
  const { id } = await params;
  const profile = await loadProfile(id);

  if (!profile) {
    notFound();
  }

  return (
    <div className="relative z-10 w-full pb-10">
      <PublicSchoolAdminProfileRender profile={profile} />
    </div>
  );
}
