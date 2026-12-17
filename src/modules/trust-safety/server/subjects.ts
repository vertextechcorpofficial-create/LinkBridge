import {
  getPublicFreelancerProfile,
  getPublicClientProfile,
  getPublicSchoolAdminProfile,
} from "@/modules/public/public-profile/services/public-profile.service";
import { encryptMessage, safeDecryptMessage } from "@/lib/message-encryption";
import type { Target } from "../policy";
import { one, get, deny, lookup, missing, rows, type Row } from "./repo";
import { checkJob, restricted } from "./safety";
export type Subject = { title: string; owner: number | null; company: number | null; data: Row; profile?: string };
export async function companyOwner(id: number) {
  const owners = await rows(
    "vs_company_user",
    { company_id: id, status: "ACTIVE", company_user_role: "OWNER" },
    "user_id,is_primary_contact",
    2,
    "-is_primary_contact",
  );
  return owners.length === 1 || (owners[0]?.is_primary_contact && !owners[1]?.is_primary_contact)
    ? Number(owners[0].user_id)
    : null;
}
export async function affiliated(id: number, user: number) {
  return !!(await lookup("vs_company_user", { user_id: user, company_id: id, status: "ACTIVE" }, "company_id"));
}
export async function subject(t: Target, id: number, user: number, role: number): Promise<Subject> {
  if (t === "JOB" || t === "COMPANY" || t === "REVIEW") {
    const isJob = t === "JOB",
      review = t === "REVIEW";
    const data = isJob
      ? await lookup(
          "vs_job_posting",
          { job_id: id },
          "job_id,company_id,created_by_user_id,job_title,job_description,job_responsibilities,job_qualifications,job_location,job_type,salary_min,salary_max,currency,work_arrangement,status",
        )
      : review
        ? await lookup(
            "vs_company_review",
            { review_id: id, ...(user ? { status: "PUBLISHED" } : {}) },
            "review_id,company_id,reviewer_user_id,review_title,review_text,overall_rating,pros,cons,is_anonymous",
          )
        : await lookup(
            "vs_company",
            { company_id: id },
            "company_id,company_name,company_description,company_website,company_mission,company_vision,company_address",
          );
    if (!data) return missing();
    const company = Number(data.company_id);
    const co = await lookup(
      "vs_company",
      { company_id: company, is_public: 1, is_active: 1, verification_status: "VERIFIED" },
      "company_name",
    );
    if (!co || (user && (await restricted("COMPANY", company)))) return missing();
    if (isJob && user) await checkJob(id);
    const owner = isJob
      ? Number(data.created_by_user_id)
      : review
        ? Number(data.reviewer_user_id)
        : await companyOwner(company);
    if (user && (owner === user || (!review && (await affiliated(company, user))))) return deny();
    delete data.reviewer_user_id;
    if (isJob) {
      const head = await onePublication(id);
      if (head) Object.assign(data, head);
    }
    return { title: String(data.job_title || data.review_title || co.company_name), owner, company, data };
  }
  if (t === "PROFILE") {
    if (id === user) return deny();
    const account = await lookup("vs_user", { user_id: id }, "role_id,user_fname,user_lname,status");
    const r = Number(account?.role_id);
    if (!account || ![1, 2, 4].includes(r) || (await restricted(t, id))) return missing();
    if (r === 4 && !(await lookup("vs_school_admin", { user_id: id }, "user_id"))) return missing();
    const p =
      r === 1
        ? await getPublicFreelancerProfile(id, role, user)
        : r === 2
          ? await getPublicClientProfile(id, user)
          : await getPublicSchoolAdminProfile(id, user);
    if (
      !p ||
      Number(p.user_id) !== id ||
      (r === 4 && (!("reportable_user_id" in p) || p.reportable_user_id !== id))
    )
      return missing();
    const data = Object.fromEntries(
      Object.entries(p).filter(([k]) =>
        /^(user_fname|user_lname|headline|profile_headline|summary|profile_summary|bio|skills|school_name|school_description|company_name|company_description|user_position|work_experience|education|social_links)$/.test(
          k,
        ),
      ),
    );
    if ("company" in p && p.company) {
      data.company_name = p.company.company_name;
      data.company_description = p.company.company_description;
    }
    return {
      title: [account.user_fname, account.user_lname].filter(Boolean).join(" ") || "Profile",
      owner: id,
      company: null,
      data,
      profile: r === 1 ? "FREELANCER" : r === 2 ? "CLIENT" : "SCHOOL_ADMIN",
    };
  }
  const msg =
    t === "MESSAGE"
      ? await lookup("vs_message", { message_id: id }, "message_id,conversation_id,sender_id,is_deleted")
      : null;
  const convId = t === "MESSAGE" ? Number(msg?.conversation_id) : id;
  if (!convId || msg?.is_deleted) return missing();
  const conv = await lookup("vs_conversation", { conversation_id: convId }, "client_id,freelancer_id,job_id");
  if (!conv) return missing();
  const parties = [Number(conv.client_id), Number(conv.freelancer_id)];
  if (!parties.includes(user)) return deny();
  const owner = parties.find((v) => v !== user);
  if (!owner || (msg && Number(msg.sender_id) !== owner)) return deny();
  const context = await transcript(convId, t === "MESSAGE" ? id : 0, 10);
  return {
    title: t === "MESSAGE" ? "Reported message" : "Reported conversation",
    owner,
    company: null,
    data: { conversation_id: convId, encrypted: encryptMessage(JSON.stringify(context), convId) },
  };
}
async function onePublication(id: number) {
  const head = await one("job_publication", { job_id: id });
  return head ? (await get("job_revision", head.revision_id)).content : null;
}
export async function transcript(conversation_id: number, anchor: number, side: number) {
  const fields = "message_id,sender_id,created_at,message_content,is_deleted";
  const first = await rows(
    "vs_message",
    { conversation_id, ...(anchor ? { message_id: { _lte: anchor } } : {}) },
    fields,
    anchor ? side + 1 : side * 2,
    "-message_id",
  );
  const last = anchor
    ? await rows("vs_message", { conversation_id, message_id: { _gt: anchor } }, fields, side, "message_id")
    : [];
  return [...first.reverse(), ...last].map((m) => ({
    ...m,
    message_content: m.is_deleted ? null : safeDecryptMessage(String(m.message_content), conversation_id),
  }));
}
