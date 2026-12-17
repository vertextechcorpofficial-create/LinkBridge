import { directusItems } from "@/lib/server/directus";
import { encryptMessage, safeDecryptMessage } from "@/lib/message-encryption";
import { forbidden, notFound } from "@/lib/server/route";
import type { ContentTargetType, ProfileSubtype } from "../types/reports.types";

export interface ResolvedContentTarget {
  target_type: ContentTargetType;
  target_id: number;
  target_subtype: ProfileSubtype | null;
  reported_user_id: number | null;
  company_id: number | null;
  title: string;
  snapshot: Record<string, unknown>;
}

const trimText = (value: unknown, max = 3000): string | null => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
};

export async function findCompanyOwnerId(companyId: number): Promise<number | null> {
  const rows = await directusItems<{ user_id: number; is_primary_contact?: boolean | number }>("vs_company_user", {
    query: new URLSearchParams({
      filter: JSON.stringify({
        company_id: { _eq: companyId },
        status: { _eq: "ACTIVE" },
        company_user_role: { _eq: "OWNER" },
      }),
      fields: "user_id,is_primary_contact",
      sort: "-is_primary_contact,company_user_id",
      limit: "1",
    }).toString(),
  });
  return rows[0]?.user_id ? Number(rows[0].user_id) : null;
}

export async function isCompanyAffiliate(companyId: number, userId: number): Promise<boolean> {
  const rows = await directusItems<{ company_user_id: number }>("vs_company_user", {
    query: new URLSearchParams({
      filter: JSON.stringify({
        company_id: { _eq: companyId },
        user_id: { _eq: userId },
        status: { _eq: "ACTIVE" },
      }),
      fields: "company_user_id",
      limit: "1",
    }).toString(),
  });
  return rows.length > 0;
}

export async function captureJobSnapshot(jobId: number): Promise<{
  title: string;
  company_id: number;
  created_by_user_id: number;
  snapshot: Record<string, unknown>;
} | null> {
  const [job] = await directusItems<Record<string, unknown>>("vs_job_posting", {
    query: new URLSearchParams({
      filter: JSON.stringify({ job_id: { _eq: jobId } }),
      fields: [
        "job_id", "company_id", "created_by_user_id", "job_title", "job_category", "job_type",
        "work_arrangement", "job_location", "job_department", "number_of_openings",
        "job_description", "job_responsibilities", "job_qualifications", "salary_type",
        "salary_min", "salary_max", "salary_negotiable", "currency", "experience_level",
        "education", "status",
      ].join(","),
      limit: "1",
    }).toString(),
  });
  if (!job) return null;

  const companyId = Number(job.company_id);
  const [[company], questions] = await Promise.all([
    directusItems<{ company_name: string; company_code: string }>("vs_company", {
      query: new URLSearchParams({
        filter: JSON.stringify({ company_id: { _eq: companyId } }),
        fields: "company_name,company_code",
        limit: "1",
      }).toString(),
    }),
    directusItems<{ question_text: string }>("vs_job_screening_question", {
      query: new URLSearchParams({
        filter: JSON.stringify({ job_id: { _eq: jobId } }),
        fields: "question_text",
        sort: "question_id",
        limit: "50",
      }).toString(),
    }),
  ]);

  const title = trimText(job.job_title, 255) || `Job #${jobId}`;
  return {
    title,
    company_id: companyId,
    created_by_user_id: Number(job.created_by_user_id),
    snapshot: {
      job_id: jobId,
      job_title: title,
      company_id: companyId,
      company_name: company?.company_name ?? null,
      company_code: company?.company_code ?? null,
      job_category: job.job_category ?? null,
      job_type: job.job_type ?? null,
      work_arrangement: job.work_arrangement ?? null,
      job_location: job.job_location ?? null,
      salary_type: job.salary_type ?? null,
      salary_min: job.salary_min ?? null,
      salary_max: job.salary_max ?? null,
      salary_negotiable: Boolean(job.salary_negotiable),
      currency: job.currency ?? "PHP",
      experience_level: job.experience_level ?? null,
      job_description: trimText(job.job_description, 4000),
      job_responsibilities: trimText(job.job_responsibilities, 3000),
      job_qualifications: trimText(job.job_qualifications, 3000),
      screening_questions: questions.map((q) => trimText(q.question_text, 500)).filter(Boolean),
      status: job.status ?? null,
    },
  };
}

export async function captureCompanySnapshot(companyId: number): Promise<{
  title: string;
  owner_user_id: number | null;
  snapshot: Record<string, unknown>;
} | null> {
  const [company] = await directusItems<Record<string, unknown>>("vs_company", {
    query: new URLSearchParams({
      filter: JSON.stringify({ company_id: { _eq: companyId } }),
      fields: [
        "company_id", "company_name", "company_legal_name", "company_code",
        "company_website", "company_email", "company_contact", "company_city",
        "company_province", "company_description", "company_mission", "company_vision",
        "verification_status", "is_public", "is_active",
      ].join(","),
      limit: "1",
    }).toString(),
  });
  if (!company) return null;
  const ownerId = await findCompanyOwnerId(companyId);
  const title = trimText(company.company_name, 255) || `Company #${companyId}`;
  return {
    title,
    owner_user_id: ownerId,
    snapshot: {
      company_id: companyId,
      company_name: title,
      company_legal_name: trimText(company.company_legal_name, 255),
      company_code: company.company_code ?? null,
      company_website: trimText(company.company_website, 255),
      company_email: trimText(company.company_email, 255),
      company_location: [company.company_city, company.company_province].filter(Boolean).join(", ") || null,
      company_description: trimText(company.company_description, 3000),
      company_mission: trimText(company.company_mission, 1500),
      company_vision: trimText(company.company_vision, 1500),
      verification_status: company.verification_status ?? null,
      is_public: Boolean(company.is_public),
      is_active: Boolean(company.is_active),
    },
  };
}

export async function captureProfileSnapshot(userId: number): Promise<{
  title: string;
  subtype: ProfileSubtype;
  company_id: number | null;
  snapshot: Record<string, unknown>;
} | null> {
  const [user] = await directusItems<Record<string, unknown>>("vs_user", {
    query: new URLSearchParams({
      filter: JSON.stringify({ user_id: { _eq: userId } }),
      fields: "user_id,role_id,role,isAdmin,user_fname,user_lname,user_email,user_position,status",
      limit: "1",
    }).toString(),
  });
  if (!user) return null;
  const roleId = user.role_id != null ? Number(user.role_id) : null;
  const roleUpper = typeof user.role === "string" ? user.role.trim().toUpperCase() : "";
  const isAdminAccount =
    Boolean(user.isAdmin) ||
    roleId === 3 ||
    roleId === 5 ||
    roleUpper === "ADMIN" ||
    roleUpper === "ADMINISTRATOR";
  if (isAdminAccount) return null;

  const subtype: ProfileSubtype =
    roleId === 2 || roleUpper === "CLIENT" || roleUpper === "EMPLOYER"
      ? "CLIENT"
      : roleId === 4 ||
          roleUpper === "SCHOOL_ADMIN" ||
          roleUpper === "SCH_ADMIN" ||
          roleUpper === "SCHOOL"
        ? "SCHOOL_ADMIN"
        : "FREELANCER";
  const fullName = [user.user_fname, user.user_lname].filter(Boolean).join(" ").trim() || `User #${userId}`;

  const snapshot: Record<string, unknown> = {
    user_id: userId,
    profile_type: subtype,
    full_name: fullName,
    user_position: trimText(user.user_position, 255),
    account_status: user.status ?? null,
  };
  let companyId: number | null = null;

  if (subtype === "FREELANCER") {
    const [profile] = await directusItems<Record<string, unknown>>("vs_job_seeker_profile", {
      query: new URLSearchParams({
        filter: JSON.stringify({ user_id: { _eq: userId } }),
        fields: "profile_headline,professional_summary,profile_visibility,expected_salary",
        limit: "1",
      }).toString(),
    }).catch(() => []);
    if (profile) {
      snapshot.headline = trimText(profile.profile_headline, 255);
      snapshot.summary = trimText(profile.professional_summary, 3000);
      snapshot.expected_salary = profile.expected_salary ?? null;
      snapshot.profile_visibility = profile.profile_visibility ?? null;
    }
  } else if (subtype === "CLIENT") {
    const [link] = await directusItems<{ company_id: number }>("vs_company_user", {
      query: new URLSearchParams({
        filter: JSON.stringify({ user_id: { _eq: userId }, status: { _eq: "ACTIVE" } }),
        fields: "company_id",
        limit: "1",
      }).toString(),
    }).catch(() => []);
    if (link?.company_id) {
      companyId = Number(link.company_id);
      const [company] = await directusItems<{ company_name: string; company_code: string }>("vs_company", {
        query: new URLSearchParams({
          filter: JSON.stringify({ company_id: { _eq: companyId } }),
          fields: "company_name,company_code",
          limit: "1",
        }).toString(),
      }).catch(() => []);
      snapshot.company_id = companyId;
      snapshot.company_name = company?.company_name ?? null;
      snapshot.company_code = company?.company_code ?? null;
    }
  } else {
    const [admin] = await directusItems<{ school_id: number }>("vs_school_admin", {
      query: new URLSearchParams({
        filter: JSON.stringify({ user_id: { _eq: userId } }),
        fields: "school_id",
        limit: "1",
      }).toString(),
    }).catch(() => []);
    if (admin?.school_id) {
      const [school] = await directusItems<{ school_name: string }>("vs_school", {
        query: new URLSearchParams({
          filter: JSON.stringify({ school_id: { _eq: admin.school_id } }),
          fields: "school_name",
          limit: "1",
        }).toString(),
      }).catch(() => []);
      snapshot.school_id = Number(admin.school_id);
      snapshot.school_name = school?.school_name ?? null;
    }
  }

  return { title: fullName, subtype, company_id: companyId, snapshot };
}

export async function resolveReportableContent(
  targetType: ContentTargetType,
  targetId: number,
  reporterUserId: number,
): Promise<ResolvedContentTarget> {
  if (targetType === "JOB") {
    const captured = await captureJobSnapshot(targetId);
    if (!captured) throw notFound("This job posting could not be found.");
    if (
      captured.created_by_user_id === reporterUserId ||
      (await isCompanyAffiliate(captured.company_id, reporterUserId))
    ) {
      throw forbidden("You cannot report a job posting belonging to your own company.");
    }
    return {
      target_type: "JOB",
      target_id: targetId,
      target_subtype: null,
      reported_user_id: captured.created_by_user_id,
      company_id: captured.company_id,
      title: captured.title,
      snapshot: captured.snapshot,
    };
  }

  if (targetType === "COMPANY") {
    const captured = await captureCompanySnapshot(targetId);
    if (!captured) throw notFound("This company could not be found.");
    if (
      captured.owner_user_id === reporterUserId ||
      (await isCompanyAffiliate(targetId, reporterUserId))
    ) {
      throw forbidden("You cannot report your own company.");
    }
    return {
      target_type: "COMPANY",
      target_id: targetId,
      target_subtype: null,
      reported_user_id: captured.owner_user_id,
      company_id: targetId,
      title: captured.title,
      snapshot: captured.snapshot,
    };
  }

  if (targetId === reporterUserId) {
    throw forbidden("You cannot report your own profile.");
  }
  const captured = await captureProfileSnapshot(targetId);
  if (!captured) throw notFound("This user profile cannot be reported.");
  return {
    target_type: "PROFILE",
    target_id: targetId,
    target_subtype: captured.subtype,
    reported_user_id: targetId,
    company_id: captured.company_id,
    title: captured.title,
    snapshot: captured.snapshot,
  };
}

/**
 * Captures an encrypted point-in-time transcript window for a message or conversation report
 * so deleted or edited messages remain inspectable by administrators.
 */
export async function captureMessageReportSnapshot(
  conversationId: number,
  anchorMessageId: number,
  reportScope: "MESSAGE" | "CONVERSATION",
): Promise<Record<string, unknown>> {
  const rows = await directusItems<{
    message_id: number;
    sender_id: number;
    message_type: string;
    message_content: string | null;
    created_at: string;
    is_deleted: boolean | number;
  }>("vs_message", {
    query: new URLSearchParams({
      filter: JSON.stringify({
        conversation_id: { _eq: conversationId },
        ...(reportScope === "MESSAGE" ? { message_id: { _lte: anchorMessageId } } : {}),
      }),
      fields: "message_id,sender_id,message_type,message_content,created_at,is_deleted",
      sort: "-message_id",
      limit: "15",
    }).toString(),
  });

  const messages = [...rows].reverse().map((m) => ({
    message_id: Number(m.message_id),
    sender_id: Number(m.sender_id),
    message_type: m.message_type,
    created_at: m.created_at,
    is_deleted: Boolean(m.is_deleted),
    message_content: m.is_deleted ? null : safeDecryptMessage(m.message_content, conversationId),
  }));

  return {
    conversation_id: conversationId,
    anchor_message_id: anchorMessageId,
    report_scope: reportScope,
    message_count: messages.length,
    encrypted_messages: encryptMessage(JSON.stringify(messages), conversationId),
  };
}

export function decryptMessageReportSnapshot(
  snapshot: Record<string, unknown> | null | undefined,
  conversationId: number,
): Array<{
  message_id: number;
  sender_id: number;
  message_type: string;
  created_at: string;
  is_deleted: boolean;
  message_content: string | null;
}> | null {
  if (!snapshot || typeof snapshot.encrypted_messages !== "string") return null;
  try {
    const plain = safeDecryptMessage(snapshot.encrypted_messages, conversationId);
    if (!plain) return null;
    const parsed = JSON.parse(plain);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function captureReviewSnapshot(reviewId: number): Promise<Record<string, unknown> | null> {
  const [review] = await directusItems<Record<string, unknown>>("vs_company_review", {
    query: new URLSearchParams({
      filter: JSON.stringify({ review_id: { _eq: reviewId } }),
      fields: [
        "review_id", "company_id", "review_title", "review_text", "overall_rating",
        "pros", "cons", "job_title", "employment_status", "is_anonymous", "status", "created_at",
      ].join(","),
      limit: "1",
    }).toString(),
  });
  if (!review) return null;
  return {
    review_id: reviewId,
    company_id: Number(review.company_id),
    review_title: trimText(review.review_title, 255),
    review_text: trimText(review.review_text, 4000),
    overall_rating: review.overall_rating ?? null,
    pros: trimText(review.pros, 2000),
    cons: trimText(review.cons, 2000),
    job_title: trimText(review.job_title, 150),
    employment_status: review.employment_status ?? null,
    is_anonymous: Boolean(review.is_anonymous),
    status: review.status ?? null,
    created_at: review.created_at ?? null,
  };
}
