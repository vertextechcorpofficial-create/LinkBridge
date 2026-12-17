import { reportReasons } from "@/modules/public/company-profile/reviews";
export const targets = ["JOB", "COMPANY", "PROFILE", "MESSAGE", "CONVERSATION", "REVIEW"] as const;
export type Target = (typeof targets)[number];
export const statuses = [
  "OPEN",
  "UNDER_REVIEW",
  "AWAITING_EDIT",
  "ESCALATED",
  "ACTION_TAKEN",
  "DISMISSED",
] as const;
export const unresolved = statuses.slice(0, 4);
export const terminal = (s: string) => s === "ACTION_TAKEN" || s === "DISMISSED";
export const publicStatus = (s: string) => (terminal(s) ? "Completed" : s === "OPEN" ? "Received" : "In Review");
export const portal = (role: string) =>
  role === "school" ? "school-admin" : role === "employer" ? "client" : "freelancer";
export const level = ["", "Low", "Medium", "High"];
const message = {
  FRAUD_OR_SCAM: "Fraud or scam",
  OFF_PLATFORM_PAYMENT: "Off-platform payment",
  HATE_SPEECH: "Hate speech",
  HARASSMENT: "Harassment",
  INAPPROPRIATE_CONTENT: "Inappropriate content",
  SPAM: "Spam",
  OTHER: "Other",
};
const common = { SPAM: "Spam", OTHER: "Other" };
const catalog: Record<Target, Record<string, string>> = {
  JOB: {
    FINANCIAL_SCAM: "Financial scam",
    UPFRONT_PAYMENT: "Upfront payment request",
    FAKE_JOB: "Fake job posting",
    CREDENTIAL_THEFT: "Credential theft",
    PERSONAL_INFORMATION: "Suspicious personal information collection",
    SUSPICIOUS_RECRUITMENT: "Suspicious recruitment",
    MISLEADING_SALARY: "Misleading salary",
    DISCRIMINATION: "Discrimination",
    MISLEADING_DESCRIPTION: "Misleading job description",
    DUPLICATE: "Duplicate posting",
    ...common,
  },
  COMPANY: {
    FRAUDULENT_COMPANY: "Fraudulent company",
    IMPERSONATION: "Company impersonation",
    UNAUTHORIZED_BUSINESS: "Unauthorized business",
    FINANCIAL_SCAM: "Financial scam",
    SUSPICIOUS_RECRUITMENT: "Suspicious recruitment",
    EXPLOITATION: "Exploitative practices",
    FALSE_INFORMATION: "Misleading information",
    INAPPROPRIATE_CONTENT: "Inappropriate content",
    ...common,
  },
  PROFILE: {
    FAKE_IDENTITY: "Fake identity",
    IMPERSONATION: "Impersonation",
    FRAUD: "Fraud",
    HATE_SPEECH: "Threats or hate speech",
    HARASSMENT: "Harassment",
    FALSE_CREDENTIALS: "False credentials",
    INAPPROPRIATE_CONTENT: "Inappropriate content",
    ...common,
  },
  REVIEW: reportReasons,
  MESSAGE: message,
  CONVERSATION: message,
};
const high = new Set(
  "FINANCIAL_SCAM UPFRONT_PAYMENT FAKE_JOB CREDENTIAL_THEFT PERSONAL_INFORMATION FRAUDULENT_COMPANY IMPERSONATION UNAUTHORIZED_BUSINESS FAKE_IDENTITY FRAUD HATE_SPEECH FRAUD_OR_SCAM OFF_PLATFORM_PAYMENT CONFIDENTIAL_INFORMATION FRAUDULENT_CONTENT".split(
    " ",
  ),
);
export const reasons = (target: Target) =>
  Object.entries(catalog[target]).map(([value, label]) => ({
    value,
    label,
    target,
    active: true,
    description: label + " on this " + target.toLowerCase(),
    severity: high.has(value) ? 3 : ["DUPLICATE", "OFF_TOPIC", "OTHER"].includes(value) ? 1 : 2,
  }));
export function priority(base: number, distinct: number, prior = false) {
  return distinct >= 5 ? 3 : Math.min(3, base + Number(distinct >= 3) + Number(prior));
}
export const grouped = (t: string) => ["JOB", "COMPANY", "PROFILE"].includes(t);
export function activeKey(t: string, id: number, reporter: number) {
  if (grouped(t)) return t + ":" + id;
  if (t === "CONVERSATION") return t + ":" + id + ":" + reporter;
  return null;
}
export function submissionKey(t: string, id: number, reporter: number, caseId: number) {
  if (t === "REVIEW") return null;
  if (t === "MESSAGE") return "message:" + id + ":" + reporter;
  return "case:" + caseId + ":" + reporter;
}
export const nextStatus = {
  CLAIM: "UNDER_REVIEW",
  RELEASE: null,
  REASSIGN: null,
  SEVERITY: null,
  ESCALATE: "ESCALATED",
  UPDATE: null,
  REQUEST_EDIT: "AWAITING_EDIT",
  RESUBMIT: "UNDER_REVIEW",
  REVISE: "AWAITING_EDIT",
  APPROVE: "ACTION_TAKEN",
  REJECT: "ACTION_TAKEN",
  QUARANTINE: "UNDER_REVIEW",
  WARN: "UNDER_REVIEW",
  FINAL_WARNING: "ACTION_TAKEN",
  REMOVE: "ACTION_TAKEN",
  SUSPEND: "ACTION_TAKEN",
  DISMISS: "DISMISSED",
  REINSTATE: "ACTION_TAKEN",
  REOPEN: "UNDER_REVIEW",
  PRESERVE_EVIDENCE: null,
  RELEASE_EVIDENCE: null,
  REVIEW_APPEAL: null,
} as const;
export type Action = keyof typeof nextStatus;
export function available(t: string): Action[] {
  const actions: Action[] = [
    "UPDATE",
    "ESCALATE",
    "DISMISS",
    "SEVERITY",
    "RELEASE",
    "REASSIGN",
    "REMOVE",
    "REINSTATE",
  ];
  if (grouped(t)) actions.push("REQUEST_EDIT", "REVISE", "APPROVE", "REJECT");
  if (grouped(t) || t === "REVIEW") actions.push("QUARANTINE");
  if (t !== "REVIEW") actions.push("WARN", "FINAL_WARNING", "SUSPEND");
  return actions;
}
export function held(status?: string) {
  return ["UNDER_REVIEW", "AWAITING_EDIT", "ESCALATED"].includes(status || "");
}
export const explain = (s: string) =>
  s
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/^./, (v) => v.toUpperCase());
export const retrySeconds = [15, 60, 300, 900, 3600];
export const appealable = ["SUSPEND", "REMOVE", "QUARANTINE", "REJECT"];
export const decisions = [
  "POLICY_VIOLATION",
  "CONFIRMED_SCAM",
  "IDENTITY_FRAUD",
  "PERSONAL_DATA",
  "ABUSE",
  "MISLEADING",
  "SPAM",
  "NO_VIOLATION",
  "CORRECTION",
  "DUPLICATE",
  "ADMIN_REVIEW",
  "OTHER",
] as const;
export function screening(score: number | null, rule: boolean, live = false, threshold = 90) {
  if (rule) return "HOLD";
  if (score === null) return "UNAVAILABLE";
  if (score >= (live ? threshold : 70)) return "HOLD";
  return score >= 70 ? "HIGH" : score >= 40 ? "MEDIUM" : "CLEAR";
}
