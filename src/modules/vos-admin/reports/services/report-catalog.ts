import { z } from "zod";
import type {
  ContentReportReasonCode,
  ContentReportResolutionAction,
  ContentReportSource,
  ContentTargetType,
  ReportSeverity,
  ReportStatus,
} from "../types/reports.types";

export const CONTENT_TARGET_META: Record<ContentTargetType, string> = {
  JOB: "Job Posting",
  COMPANY: "Company",
  PROFILE: "User Profile",
};

export const PROFILE_SUBTYPE_META = {
  FREELANCER: "Freelancer",
  CLIENT: "Client",
  SCHOOL_ADMIN: "School Admin",
} as const;

export const REPORT_SEVERITY_META: Record<ReportSeverity, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
};

export const REPORT_SOURCE_META: Record<ContentReportSource, string> = {
  USER: "User Report",
  AI_POLICY_CHECK: "AI Policy Check",
};

export const JOB_REASON_META = {
  FINANCIAL_SCAM: "Financial scam",
  UPFRONT_PAYMENT: "Upfront payment request",
  FAKE_JOB: "Fake job posting",
  CREDENTIAL_THEFT: "Credential theft / OTP request",
  SUSPICIOUS_RECRUITMENT: "Suspicious recruitment",
  MISLEADING_SALARY: "Misleading salary",
  DISCRIMINATION: "Discrimination",
  MISLEADING_DESCRIPTION: "Misleading job description",
  DUPLICATE: "Duplicate posting",
  SPAM: "Spam",
  OTHER: "Other",
} as const;

export const COMPANY_REASON_META = {
  FRAUDULENT_COMPANY: "Fraudulent company",
  IMPERSONATION: "Company impersonation",
  UNAUTHORIZED_BUSINESS: "Unauthorized business",
  FINANCIAL_SCAM: "Financial scam",
  SUSPICIOUS_RECRUITMENT: "Suspicious recruitment",
  FALSE_INFORMATION: "False or misleading information",
  INAPPROPRIATE_CONTENT: "Inappropriate content",
  SPAM: "Spam",
  OTHER: "Other",
} as const;

export const PROFILE_REASON_META = {
  FAKE_IDENTITY: "Fake identity",
  IMPERSONATION: "Impersonation",
  FRAUD: "Fraud or scam",
  HARASSMENT: "Harassment",
  HATE_SPEECH: "Threats or hate speech",
  FALSE_CREDENTIALS: "False credentials",
  INAPPROPRIATE_CONTENT: "Inappropriate content",
  SPAM: "Spam",
  OTHER: "Other",
} as const;

export const CONTENT_REASON_BY_TARGET: Record<ContentTargetType, Record<string, string>> = {
  JOB: JOB_REASON_META,
  COMPANY: COMPANY_REASON_META,
  PROFILE: PROFILE_REASON_META,
};

export const ALL_CONTENT_REASON_META: Record<string, string> = {
  ...JOB_REASON_META,
  ...COMPANY_REASON_META,
  ...PROFILE_REASON_META,
  AI_POLICY_FLAG: "AI Policy Check Flag",
};

const HIGH_SEVERITY_REASONS = new Set<string>([
  "FINANCIAL_SCAM",
  "UPFRONT_PAYMENT",
  "FAKE_JOB",
  "CREDENTIAL_THEFT",
  "FRAUDULENT_COMPANY",
  "IMPERSONATION",
  "UNAUTHORIZED_BUSINESS",
  "FAKE_IDENTITY",
  "FRAUD",
  "HATE_SPEECH",
]);

const LOW_SEVERITY_REASONS = new Set<string>(["DUPLICATE", "OTHER"]);

export function defaultSeverityForReason(reasonCode: string): ReportSeverity {
  if (HIGH_SEVERITY_REASONS.has(reasonCode)) return "HIGH";
  if (LOW_SEVERITY_REASONS.has(reasonCode)) return "LOW";
  return "MEDIUM";
}

export const JOB_ACTION_META = {
  NO_ACTION: "No action",
  WARN_USER: "Warn employer",
  CLOSE_JOB: "Close job posting",
  RESTRICT_USER: "Restrict employer account",
  SUSPEND_USER: "Suspend employer",
  BAN_USER: "Permanent ban",
} as const;

export const COMPANY_ACTION_META = {
  NO_ACTION: "No action",
  WARN_USER: "Warn company owner",
  HIDE_COMPANY: "Hide company profile",
  SUSPEND_COMPANY: "Suspend company & close jobs",
  RESTRICT_USER: "Restrict company owner",
  SUSPEND_USER: "Suspend company owner",
  BAN_USER: "Permanent ban",
} as const;

export const PROFILE_ACTION_META = {
  NO_ACTION: "No action",
  WARN_USER: "Warn user",
  RESTRICT_USER: "Restrict account",
  SUSPEND_USER: "Suspend user account",
  BAN_USER: "Permanent ban",
} as const;

export const CONTENT_ACTION_BY_TARGET: Record<ContentTargetType, Record<string, string>> = {
  JOB: JOB_ACTION_META,
  COMPANY: COMPANY_ACTION_META,
  PROFILE: PROFILE_ACTION_META,
};

export const ALL_CONTENT_ACTION_META: Record<ContentReportResolutionAction, string> = {
  NO_ACTION: "No action",
  WARN_USER: "Warn user",
  CLOSE_JOB: "Close job posting",
  HIDE_COMPANY: "Hide company profile",
  SUSPEND_COMPANY: "Suspend company",
  RESTRICT_USER: "Restrict account",
  SUSPEND_USER: "Suspend user",
  BAN_USER: "Permanent ban",
};

export function openReportKey(
  source: ContentReportSource,
  targetType: ContentTargetType,
  targetId: number,
  reporterUserId: number | null,
): string {
  return `${source}:${targetType}:${targetId}:${reporterUserId ?? 0}`;
}

const contentSubmitSchema = z.strictObject({
  target_type: z.enum(["JOB", "COMPANY", "PROFILE"]),
  target_id: z.number().int().positive(),
  reason_code: z.string().trim().min(1).max(64),
  report_details: z
    .string()
    .max(2000)
    .trim()
    .nullish()
    .transform((v) => v || null),
});

export function validateContentReportSubmission(input: unknown) {
  const parsed = contentSubmitSchema.safeParse(input);
  if (!parsed.success) return parsed;
  const allowed = CONTENT_REASON_BY_TARGET[parsed.data.target_type];
  if (!Object.hasOwn(allowed, parsed.data.reason_code)) {
    return {
      success: false as const,
      error: new z.ZodError([
        {
          code: "custom",
          path: ["reason_code"],
          message: "Select a valid report reason for this item.",
        },
      ]),
    };
  }
  return {
    success: true as const,
    data: {
      ...parsed.data,
      reason_code: parsed.data.reason_code as ContentReportReasonCode,
    },
  };
}

export function validateContentReportPatch(targetType: ContentTargetType, input: unknown) {
  const allowedActions = Object.keys(CONTENT_ACTION_BY_TARGET[targetType]) as [
    ContentReportResolutionAction,
    ...ContentReportResolutionAction[],
  ];
  const schema = z
    .strictObject({
      status: z.enum(["UNDER_REVIEW", "ACTIONED", "DISMISSED"] as [
        Exclude<ReportStatus, "PENDING">,
        ...Exclude<ReportStatus, "PENDING">[],
      ]),
      review_decision: z
        .enum(["VALID", "INVALID", "INSUFFICIENT_EVIDENCE", "DUPLICATE"])
        .nullish()
        .transform((v) => v ?? null),
      admin_response: z
        .string()
        .max(1500)
        .trim()
        .nullish()
        .transform((v) => v || null),
      resolution_action: z.enum(allowedActions).default("NO_ACTION"),
      resolution_reason: z
        .string()
        .max(500)
        .trim()
        .nullish()
        .transform((v) => v || null),
    })
    .refine(
      (data) =>
        (data.status === "UNDER_REVIEW" || !!data.resolution_reason) &&
        (data.status === "ACTIONED" || data.resolution_action === "NO_ACTION"),
      "Give a reason to resolve a report. Only actioned reports can apply moderation.",
    );
  return schema.safeParse(input);
}

export function contentReasonLabel(targetType: ContentTargetType, reasonCode: string): string {
  return CONTENT_REASON_BY_TARGET[targetType]?.[reasonCode] ?? ALL_CONTENT_REASON_META[reasonCode] ?? reasonCode;
}

export type ReportRefPrefix = "JOB" | "CMP" | "PRF" | "MSG" | "CNV" | "REV";

const REF_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export function reportRefPrefixForContent(targetType: ContentTargetType): ReportRefPrefix {
  if (targetType === "JOB") return "JOB";
  if (targetType === "COMPANY") return "CMP";
  return "PRF";
}

export function generateReportReferenceNo(prefix: ReportRefPrefix): string {
  const bytes = new Uint8Array(6);
  if (typeof globalThis.crypto?.getRandomValues === "function") {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let code = "";
  for (let i = 0; i < bytes.length; i++) {
    code += REF_ALPHABET[bytes[i] % REF_ALPHABET.length];
  }
  return `RPT-${prefix}-${code}`;
}

export function formatReportReference(
  referenceNo: string | null | undefined,
  fallbackPrefix: ReportRefPrefix,
  reportId: number | string,
): string {
  const trimmed = typeof referenceNo === "string" ? referenceNo.trim() : "";
  if (trimmed) return trimmed;
  return `RPT-${fallbackPrefix}-${reportId}`;
}
