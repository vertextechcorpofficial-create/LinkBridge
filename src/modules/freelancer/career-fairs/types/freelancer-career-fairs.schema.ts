// src/modules/freelancer/career-fairs/types/freelancer-career-fairs.schema.ts
import { z } from "zod";

export const FreelancerRsvpActionSchema = z.object({
  action: z.enum(["register", "cancel", "check_in"]),
});

export type FreelancerRsvpActionInput = z.infer<typeof FreelancerRsvpActionSchema>;
