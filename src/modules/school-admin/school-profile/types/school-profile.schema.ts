// src/modules/school-admin/school-profile/types/school-profile.schema.ts
import { z } from 'zod';

import {
  SCHOOL_CONTACT_ERROR,
  SCHOOL_CONTACT_MAX_LENGTH,
  isValidSchoolContactNo,
} from '../services/school-profile.helpers';

export const updateSchoolProfileSchema = z.object({
  school_name: z
    .string()
    .min(2, 'School name must be at least 2 characters')
    .max(255, 'School name must be 255 characters or fewer'),
  school_type: z.enum(['University', 'College', 'Technical/Vocational', 'Other']),
  school_logo_url: z.string().max(500, 'School logo URL must be 500 characters or fewer').nullable().optional().or(z.literal('')),
  school_cover: z.string().max(500, 'School cover URL must be 500 characters or fewer').nullable().optional().or(z.literal('')),
  school_description: z.string().max(65535, 'School description must be 65535 characters or fewer').nullable().optional().or(z.literal('')),
  school_mission: z.string().max(65535, 'School mission must be 65535 characters or fewer').nullable().optional().or(z.literal('')),
  school_values: z.string().max(65535, 'School values must be 65535 characters or fewer').nullable().optional().or(z.literal('')),
  school_email: z
    .string()
    .max(255, 'School email must be 255 characters or fewer')
    .email('Invalid email format')
    .nullable()
    .optional()
    .or(z.literal('')),
  school_contact_no: z
    .string()
    .max(SCHOOL_CONTACT_MAX_LENGTH, 'Contact number is too long')
    .refine(isValidSchoolContactNo, { message: SCHOOL_CONTACT_ERROR })
    .nullable()
    .optional(),
  school_website: z.string().max(500, 'School website must be 500 characters or fewer').nullable().optional().or(z.literal('')),
  school_facebook: z.string().max(255, 'Facebook URL must be 255 characters or fewer').nullable().optional().or(z.literal('')),
  school_linkedin: z.string().max(500, 'LinkedIn URL must be 500 characters or fewer').nullable().optional().or(z.literal('')),
  address_line: z.string().max(500, 'Street address must be 500 characters or fewer').nullable().optional().or(z.literal('')),
  barangay: z.string().max(255, 'Barangay must be 255 characters or fewer').nullable().optional().or(z.literal('')),
  city_municipality: z
    .string()
    .min(1, 'City/Municipality is required')
    .max(255, 'City/Municipality must be 255 characters or fewer'),
  province: z
    .string()
    .min(1, 'Province is required')
    .max(255, 'Province must be 255 characters or fewer'),
  postal_code: z.string().max(20, 'Postal code must be 20 characters or fewer').nullable().optional().or(z.literal('')),
  country: z.string().max(100, 'Country must be 100 characters or fewer').optional().or(z.literal('')),
  is_public: z.union([z.boolean(), z.number()]).optional(),
});

export type UpdateSchoolProfileSchemaType = z.infer<typeof updateSchoolProfileSchema>;
