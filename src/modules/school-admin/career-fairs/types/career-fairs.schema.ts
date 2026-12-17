// src/modules/school-admin/career-fairs/types/career-fairs.schema.ts
import { z } from "zod";
import { parseManilaTimestampMs } from "@/lib/datetime";

export const CareerFairAccessScopeSchema = z.enum([
  "INSTITUTION_EXCLUSIVE",
  "PUBLIC",
]);

export const CareerFairEventFormatSchema = z.enum([
  "ONLINE",
  "ONSITE",
  "HYBRID",
]);

const OptionalHttpUrlSchema = z
  .string()
  .trim()
  .max(500, "URL must not exceed 500 characters.")
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "URL must start with http:// or https://." }
  )
  .nullish()
  .transform((val) => (val && val.trim() ? val.trim() : null));

export const CareerFairEventStatusSchema = z.enum([
  "DRAFT",
  "PUBLISHED",
  "REGISTRATION_OPEN",
  "LIVE",
  "COMPLETED",
  "CANCELLED",
]);

export const CareerFairBoothStatusSchema = z.enum([
  "INVITED",
  "APPLIED",
  "APPROVED",
  "ACTIVE",
  "WITHDRAWN",
]);

export const CareerFairMeetingFormatSchema = z.enum([
  "ONLINE",
  "ONSITE",
  "PHONE",
]);

export const CareerFairQueueModeSchema = z.enum([
  "TIME_SLOTTED",
  "FIRST_COME",
]);

const ManilaDateTimeStringSchema = z
  .string()
  .trim()
  .min(1, "Timestamp is required.")
  .refine((val) => parseManilaTimestampMs(val) !== null, {
    message: "Invalid Asia/Manila date-time value.",
  });

const makeOptionalBoundedIntSchema = (max: number, label: string) =>
  z
    .number()
    .int()
    .positive()
    .max(max, `${label} cannot exceed ${max.toLocaleString("en-US")}.`)
    .nullish()
    .transform((val) => val ?? null);

/**
 * Schema for creating a new School Admin Career Fair Event (`DRAFT` or `PUBLISHED`).
 * Enforces `registration_opens_at <= starts_at < ends_at` in Asia/Manila (UTC+8).
 */
export const CreateCareerFairEventSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, "Event title must be at least 3 characters.")
      .max(160, "Event title must not exceed 160 characters."),
    description: z
      .string()
      .trim()
      .max(10000, "Description must not exceed 10,000 characters.")
      .nullable()
      .optional(),
    banner_file_id: z
      .string()
      .trim()
      .max(100, "Banner file identifier is too long.")
      .nullable()
      .optional(),
    access_scope: CareerFairAccessScopeSchema.default("INSTITUTION_EXCLUSIVE"),
    event_format: CareerFairEventFormatSchema.default("ONLINE"),
    venue_address: z
      .string()
      .trim()
      .max(300, "Venue address must not exceed 300 characters.")
      .nullable()
      .optional(),
    meeting_url: OptionalHttpUrlSchema,
    external_registration_url: OptionalHttpUrlSchema,
    target_course_ids: z
      .array(z.number().int().positive())
      .max(200)
      .nullable()
      .optional(),
    target_school_years: z
      .array(z.string().trim().min(1).max(50))
      .max(50)
      .nullable()
      .optional(),
    include_alumni: z.boolean().default(true),
    registration_opens_at: ManilaDateTimeStringSchema,
    starts_at: ManilaDateTimeStringSchema,
    ends_at: ManilaDateTimeStringSchema,
    max_booths: makeOptionalBoundedIntSchema(1000, "Max booths"),
    max_attendees: makeOptionalBoundedIntSchema(100000, "Max attendees"),
    initial_status: z.enum(["DRAFT", "PUBLISHED"]).default("DRAFT"),
  })
  .superRefine((data, ctx) => {
    const regMs = parseManilaTimestampMs(data.registration_opens_at);
    const startMs = parseManilaTimestampMs(data.starts_at);
    const endMs = parseManilaTimestampMs(data.ends_at);

    if (regMs !== null && startMs !== null && regMs > startMs) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["registration_opens_at"],
        message: "Registration open time must be on or before event start time.",
      });
    }
    if (startMs !== null && endMs !== null && startMs >= endMs) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ends_at"],
        message: "Event end time must be strictly after event start time.",
      });
    }
    if (
      (data.event_format === "ONSITE" || data.event_format === "HYBRID") &&
      (!data.venue_address || data.venue_address.trim().length < 3)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["venue_address"],
        message: "Venue address is required for on-site or hybrid career fairs.",
      });
    }
  });

export type CreateCareerFairEventInput = z.infer<typeof CreateCareerFairEventSchema>;

/**
 * Schema for updating event metadata & schedule (`PATCH /api/school-admin/career-fairs/[eventId]`).
 */
export const UpdateCareerFairEventDetailsSchema = z.object({
  action: z.literal("update_details"),
  title: z
    .string()
    .trim()
    .min(3, "Event title must be at least 3 characters.")
    .max(160, "Event title must not exceed 160 characters.")
    .optional(),
  description: z
    .string()
    .trim()
    .max(10000, "Description must not exceed 10,000 characters.")
    .nullable()
    .optional(),
  banner_file_id: z
    .string()
    .trim()
    .max(100)
    .nullable()
    .optional(),
  access_scope: CareerFairAccessScopeSchema.optional(),
  event_format: CareerFairEventFormatSchema.optional(),
  venue_address: z
    .string()
    .trim()
    .max(300, "Venue address must not exceed 300 characters.")
    .nullable()
    .optional(),
  meeting_url: OptionalHttpUrlSchema.optional(),
  external_registration_url: OptionalHttpUrlSchema.optional(),
  target_course_ids: z
    .array(z.number().int().positive())
    .max(200)
    .nullable()
    .optional(),
  target_school_years: z
    .array(z.string().trim().min(1).max(50))
    .max(50)
    .nullable()
    .optional(),
  include_alumni: z.boolean().optional(),
  registration_opens_at: ManilaDateTimeStringSchema.optional(),
  starts_at: ManilaDateTimeStringSchema.optional(),
  ends_at: ManilaDateTimeStringSchema.optional(),
  max_booths: z.number().int().positive().max(1000, "Max booths cannot exceed 1,000.").nullable().optional(),
  max_attendees: z.number().int().positive().max(100000, "Max attendees cannot exceed 100,000.").nullable().optional(),
});

/**
 * Schema for transitioning `event_status`.
 * Requires non-empty `cancel_reason` when transitioning to `CANCELLED`.
 */
export const TransitionCareerFairStatusSchema = z
  .object({
    action: z.literal("transition_status"),
    target_status: CareerFairEventStatusSchema,
    cancel_reason: z
      .string()
      .trim()
      .max(500, "Cancellation reason must not exceed 500 characters.")
      .nullable()
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.target_status === "CANCELLED" &&
      (!data.cancel_reason || data.cancel_reason.trim().length < 5)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["cancel_reason"],
        message: "A cancellation reason (at least 5 characters) is required.",
      });
    }
  });

export const PatchCareerFairEventSchema = z.discriminatedUnion("action", [
  UpdateCareerFairEventDetailsSchema,
  TransitionCareerFairStatusSchema,
]);

export type PatchCareerFairEventInput = z.infer<typeof PatchCareerFairEventSchema>;

/**
 * Schema for inviting verified companies to host booths (`POST .../booths`).
 */
export const InviteEmployersToEventSchema = z.object({
  company_ids: z
    .array(z.number().int().positive())
    .min(1, "Select at least one verified company to invite.")
    .max(50, "You can invite at most 50 companies at once.")
    .refine((ids) => new Set(ids).size === ids.length, {
      message: "Duplicate company IDs are not allowed.",
    }),
  invitation_note: z
    .string()
    .trim()
    .max(1000, "Invitation note must not exceed 1,000 characters.")
    .nullable()
    .optional(),
  meeting_format: CareerFairMeetingFormatSchema.default("ONLINE"),
  queue_mode: CareerFairQueueModeSchema.default("TIME_SLOTTED"),
});

export type InviteEmployersToEventInput = z.infer<typeof InviteEmployersToEventSchema>;

/**
 * Schema for approving, assigning onsite booth location, or withdrawing a booth (`PATCH .../booths/[boothId]`).
 */
export const ReviewEmployerBoothSchema = z
  .object({
    action: z.enum(["approve", "withdraw", "update_location"]),
    onsite_booth_location: z
      .string()
      .trim()
      .max(160, "Booth location must not exceed 160 characters.")
      .nullable()
      .optional(),
    review_remarks: z
      .string()
      .trim()
      .max(500, "Remarks must not exceed 500 characters.")
      .nullable()
      .optional(),
    withdrawal_reason: z
      .string()
      .trim()
      .max(500, "Withdrawal reason must not exceed 500 characters.")
      .nullable()
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.action === "withdraw" &&
      (!data.withdrawal_reason || data.withdrawal_reason.trim().length < 3)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["withdrawal_reason"],
        message: "Please provide a brief reason when withdrawing a booth.",
      });
    }
  });

export type ReviewEmployerBoothInput = z.infer<typeof ReviewEmployerBoothSchema>;

/**
 * Schema for dispatching cohort invitations to registered students (`POST .../cohorts`).
 */
export const DispatchStudentCohortInvitesSchema = z.object({
  course_ids: z
    .array(z.number().int().positive())
    .max(200)
    .nullable()
    .optional(),
  school_years: z
    .array(z.string().trim().min(1).max(50))
    .max(50)
    .nullable()
    .optional(),
  include_alumni: z.boolean().optional(),
});

export type DispatchStudentCohortInvitesInput = z.infer<
  typeof DispatchStudentCohortInvitesSchema
>;

/**
 * Schema for employer responding to a booth invitation link (`POST /api/client/career-fairs/invites/[token]`).
 */
export const RespondEmployerInviteSchema = z
  .object({
    action: z.enum(["accept", "decline"]),
    meeting_format: CareerFairMeetingFormatSchema.optional(),
    queue_mode: CareerFairQueueModeSchema.optional(),
    external_meeting_url: OptionalHttpUrlSchema,
    decline_reason: z
      .string()
      .trim()
      .max(500, "Decline reason must not exceed 500 characters.")
      .nullable()
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.action === "decline" &&
      data.decline_reason &&
      data.decline_reason.trim().length > 0 &&
      data.decline_reason.trim().length < 3
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["decline_reason"],
        message: "Decline reason must be at least 3 characters if provided.",
      });
    }
  });

export type RespondEmployerInviteInput = z.infer<typeof RespondEmployerInviteSchema>;

/**
 * Schema for School Admin revoking a pending employer invite (`PATCH .../invites/[inviteId]`).
 */
export const RevokeEmployerInviteSchema = z.object({
  action: z.literal("revoke"),
});

export type RevokeEmployerInviteInput = z.infer<typeof RevokeEmployerInviteSchema>;

/**
 * Schema for student/freelancer confirming or cancelling RSVP (`POST /api/freelancer/career-fairs/[eventId]/rsvp`).
 */
export const RespondStudentRsvpSchema = z.object({
  action: z.enum(["register", "cancel"]),
});

export type RespondStudentRsvpInput = z.infer<typeof RespondStudentRsvpSchema>;
