// src/modules/client/messaging/utils/reply-templates.ts

export const TEMPLATE_TITLE_MAX_LENGTH = 100;
export const TEMPLATE_BODY_MAX_LENGTH = 2000;
export const MAX_TEMPLATES_PER_USER = 50;

export interface ReplyTemplateRecord {
  template_id: number;
  user_id: number;
  title: string;
  body: string;
  sort_order: number;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface ReplyTemplateItem {
  /** Stable UI identifier: `starter:<slug>` for built-ins, `custom:<id>` for saved rows */
  key: string;
  templateId: number | null;
  title: string;
  body: string;
  isDefault: boolean;
  updatedAt?: string | null;
}

export const TEMPLATE_VARIABLES = [
  { token: "{first}", label: "First name", description: "Recipient's first name" },
  { token: "{role}", label: "Job title", description: "Job title or 'the position'" },
] as const;

export const STARTER_REPLY_TEMPLATES: readonly ReplyTemplateItem[] = [
  {
    key: "starter:interview-instructions",
    templateId: null,
    title: "Interview instructions",
    body: "Hi {first},\n\nThank you for your interest in {role}. Please join the interview using the details in your invitation. Have a copy of your résumé ready and let us know if you need any accommodations.",
    isDefault: true,
  },
  {
    key: "starter:availability",
    templateId: null,
    title: "Availability",
    body: "Hi {first},\n\nWe’d like to schedule an interview for {role}. Could you share two or three times that work for you this week, including your time zone?",
    isDefault: true,
  },
  {
    key: "starter:follow-up",
    templateId: null,
    title: "Follow-up",
    body: "Hi {first},\n\nThank you for taking the time to speak with us about {role}. We’re reviewing the interviews and will follow up with next steps. Please let us know if you have any questions.",
    isDefault: true,
  },
];

export function toCustomTemplateItem(row: ReplyTemplateRecord): ReplyTemplateItem {
  return {
    key: `custom:${row.template_id}`,
    templateId: row.template_id,
    title: row.title,
    body: row.body,
    isDefault: false,
    updatedAt: row.updated_at ?? null,
  };
}

/**
 * Replaces `{first}` and `{role}` placeholders safely across the entire template.
 * Falls back cleanly when recipient or job is blank so greetings never read "Hi ,".
 */
export function interpolateReplyTemplate(
  templateBody: string,
  recipient: string,
  job?: string | null
): string {
  const firstName = recipient.trim().split(/\s+/).filter(Boolean)[0] || "there";
  const roleLabel = job?.trim() || "the position";
  return templateBody
    .replaceAll("{first}", firstName)
    .replaceAll("{role}", roleLabel);
}

export interface TemplateValidationResult {
  ok: true;
  title: string;
  body: string;
}

export interface TemplateValidationError {
  ok: false;
  error: string;
}

export function validateReplyTemplateInput(
  rawTitle: unknown,
  rawBody: unknown
): TemplateValidationResult | TemplateValidationError {
  if (typeof rawTitle !== "string") {
    return { ok: false, error: "Template name is required." };
  }
  if (typeof rawBody !== "string") {
    return { ok: false, error: "Template message is required." };
  }

  const title = rawTitle.trim().replace(/\s+/g, " ");
  const body = rawBody.trim();

  if (!title) {
    return { ok: false, error: "Template name cannot be empty." };
  }
  if (title.length > TEMPLATE_TITLE_MAX_LENGTH) {
    return {
      ok: false,
      error: `Template name must be ${TEMPLATE_TITLE_MAX_LENGTH} characters or fewer.`,
    };
  }
  if (!body) {
    return { ok: false, error: "Template message cannot be empty." };
  }
  if (body.length > TEMPLATE_BODY_MAX_LENGTH) {
    return {
      ok: false,
      error: `Template message must be ${TEMPLATE_BODY_MAX_LENGTH} characters or fewer.`,
    };
  }

  return { ok: true, title, body };
}
