// src/modules/vos-admin/career-fairs/types/admin-career-fairs.schema.ts
import { z } from "zod";
import { parseManilaTimestampMs } from "@/lib/datetime";

export const AdminEventFormatSchema = z.enum(["ONLINE", "ONSITE", "HYBRID"]);

export const AdminEventStatusSchema = z.enum([
  "DRAFT",
  "PUBLISHED",
  "REGISTRATION_OPEN",
  "LIVE",
  "COMPLETED",
  "CANCELLED",
]);

export const AdminMeetingFormatSchema = z.enum(["ONLINE", "ONSITE", "PHONE"]);

export const AdminQueueModeSchema = z.enum(["TIME_SLOTTED", "FIRST_COME"]);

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

const DateTimeStringSchema = z
  .string()
  .trim()
  .min(1, "Timestamp is required.")
  .refine((val) => parseManilaTimestampMs(val) !== null, {
    message: "Invalid date-time value.",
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
 * Schema for creating a platform-wide industry Career Fair (`host_type = 'PLATFORM'`, `access_scope = 'PUBLIC'`).
 */
export const CreateAdminPlatformEventSchema = z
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
    event_format: AdminEventFormatSchema.default("ONLINE"),
    venue_address: z
      .string()
      .trim()
      .max(300, "Venue address must not exceed 300 characters.")
      .nullable()
      .optional(),
    meeting_url: OptionalHttpUrlSchema,
    external_registration_url: OptionalHttpUrlSchema,
    registration_opens_at: DateTimeStringSchema,
    starts_at: DateTimeStringSchema,
    ends_at: DateTimeStringSchema,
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

export type CreateAdminPlatformEventInput = z.infer<typeof CreateAdminPlatformEventSchema>;

export const UpdateAdminPlatformEventDetailsSchema = z.object({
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
  event_format: AdminEventFormatSchema.optional(),
  venue_address: z
    .string()
    .trim()
    .max(300, "Venue address must not exceed 300 characters.")
    .nullable()
    .optional(),
  meeting_url: OptionalHttpUrlSchema.optional(),
  external_registration_url: OptionalHttpUrlSchema.optional(),
  registration_opens_at: DateTimeStringSchema.optional(),
  starts_at: DateTimeStringSchema.optional(),
  ends_at: DateTimeStringSchema.optional(),
  max_booths: z
    .number()
    .int()
    .positive()
    .max(1000, "Max booths cannot exceed 1,000.")
    .nullable()
    .optional(),
  max_attendees: z
    .number()
    .int()
    .positive()
    .max(100000, "Max attendees cannot exceed 100,000.")
    .nullable()
    .optional(),
});

export const TransitionAdminEventStatusSchema = z
  .object({
    action: z.literal("transition_status"),
    target_status: AdminEventStatusSchema,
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

export const PatchAdminEventSchema = z.discriminatedUnion("action", [
  UpdateAdminPlatformEventDetailsSchema,
  TransitionAdminEventStatusSchema,
]);

export type PatchAdminEventInput = z.infer<typeof PatchAdminEventSchema>;

export const AdminInviteEmployersSchema = z.object({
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
  meeting_format: AdminMeetingFormatSchema.default("ONLINE"),
  queue_mode: AdminQueueModeSchema.default("TIME_SLOTTED"),
});

export type AdminInviteEmployersInput = z.infer<typeof AdminInviteEmployersSchema>;

export const AdminReviewBoothSchema = z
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

export type AdminReviewBoothInput = z.infer<typeof AdminReviewBoothSchema>;

export const AdminRevokeInviteSchema = z.object({
  action: z.literal("revoke"),
});

export type AdminRevokeInviteInput = z.infer<typeof AdminRevokeInviteSchema>;
