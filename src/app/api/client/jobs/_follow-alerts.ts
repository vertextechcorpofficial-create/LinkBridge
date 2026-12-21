// src/app/api/client/jobs/_follow-alerts.ts
import { directusItems, directusItemsWhereIn } from "@/lib/server/directus";
import { createFreelancerNotification } from "@/lib/notifications/services/freelancer-notifications";
import { isInAppEnabledForUser } from "@/lib/notifications/preference-check";

const BATCH_SIZE = 20;

interface FollowerRow {
  freelancer_user_id: number;
  notify_new_jobs?: number | boolean | null;
}

interface UserStatusRow {
  user_id: number;
  is_blocked?: number | boolean | null;
  is_deleted?: unknown;
}

/**
 * Non-blocking broadcast of a newly ACTIVE job post to all active freelancer
 * followers who have `notify_new_jobs = 1` and in-app `JOB_ALERTS` enabled.
 */
export async function notifyFollowersOfNewJob(params: {
  companyId: number;
  companyName?: string | null;
  jobId: number;
  jobTitle?: string | null;
}) {
  try {
    const { companyId, jobId } = params;
    if (!companyId || !jobId) return;

    const followers = await directusItems<FollowerRow>("vs_company_follower", {
      query: `filter[company_id][_eq]=${companyId}&filter[notify_new_jobs][_eq]=1&fields=freelancer_user_id,notify_new_jobs&limit=-1`,
    });

    if (followers.length === 0) return;

    const userIds = [...new Set(followers.map((f) => Number(f.freelancer_user_id)).filter(Boolean))];
    if (userIds.length === 0) return;

    // Exclude blocked or deleted users
    const users = await directusItemsWhereIn<UserStatusRow>(
      "vs_user",
      "user_id",
      userIds,
      "user_id,is_blocked,is_deleted"
    );
    const activeUserIds = users
      .filter((u) => {
        const blocked = u.is_blocked === 1 || u.is_blocked === true;
        const deleted = u.is_deleted === 1 || u.is_deleted === true;
        return !blocked && !deleted;
      })
      .map((u) => Number(u.user_id));

    if (activeUserIds.length === 0) return;

    let companyName = params.companyName?.trim() || "";
    if (!companyName) {
      const companies = await directusItems<{ company_name?: string }>("vs_company", {
        query: `filter[company_id][_eq]=${companyId}&fields=company_name&limit=1`,
      });
      companyName = companies[0]?.company_name?.trim() || "A company you follow";
    }

    const jobTitle = params.jobTitle?.trim() || "a new job opportunity";

    for (let i = 0; i < activeUserIds.length; i += BATCH_SIZE) {
      const batch = activeUserIds.slice(i, i + BATCH_SIZE);
      await Promise.allSettled(
        batch.map(async (recipientUserId) => {
          const enabled = await isInAppEnabledForUser(recipientUserId, "JOB_ALERTS");
          if (enabled === false || enabled === null) return;

          await createFreelancerNotification({
            event_type: "FOLLOWED_COMPANY_NEW_JOB",
            recipient_user_id: recipientUserId,
            entity_type: "JOB_POSTING",
            entity_id: jobId,
            category: "JOB_ALERTS",
            title: `New job from ${companyName}`,
            message: `${companyName} posted a new role: ${jobTitle}`,
            action_url: `/freelancer/jobs/${jobId}`,
            payload: {
              company_id: companyId,
              job_id: jobId,
            },
          });
        })
      );
    }
  } catch (err) {
    console.error("[jobs/_follow-alerts] Failed to notify followers of new job:", err);
  }
}
