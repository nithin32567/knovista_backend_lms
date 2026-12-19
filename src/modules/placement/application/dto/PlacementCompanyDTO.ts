import { z } from 'zod';

const nullableString = z.preprocess(
  (value) => (value === '' ? null : value),
  z.string().trim().nullable().optional()
);

const nullableEmail = z.preprocess(
  (value) => (value === '' ? null : value),
  z.string().trim().email().max(255).nullable().optional()
);

const calendarDateValue = z.preprocess((value) => {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/.exec(trimmed);
    if (match) {
      const year = Number(match[1]);
      const month = Number(match[2]);
      const day = Number(match[3]);
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        const utcDate = new Date(Date.UTC(year, month - 1, day));
        if (
          utcDate.getUTCFullYear() === year &&
          utcDate.getUTCMonth() === month - 1 &&
          utcDate.getUTCDate() === day
        ) {
          return utcDate;
        }
      }
    }
  }
  return value;
}, z.date());

const nullableCalendarDate = z.preprocess((value) => {
  if (value === '' || value === null || value === undefined) {
    return null;
  }
  return value;
}, calendarDateValue.nullable().optional());

const nullableDate = z.preprocess((value) => {
  if (value === '' || value === null || value === undefined) {
    return null;
  }
  return value;
}, z.coerce.date().nullable().optional());

const optionalPositiveInt = z.preprocess((value) => {
  if (value === '' || value === null || value === undefined || value === 0 || value === '0') {
    return null;
  }
  return value;
}, z.coerce.number().int().positive().nullable().optional());

const nullableVacancies = z.preprocess((value) => {
  if (value === '' || value === null || value === undefined) {
    return null;
  }
  return value;
}, z.coerce.number().int().min(0).nullable().optional());

const optionalActorId = z.preprocess((value) => {
  if (value === '' || value === null || value === undefined) {
    return undefined;
  }
  return value;
}, z.coerce.number().int().positive().optional());

export const ListPlacementCompaniesQuerySchema = z.object({
  section_id: z.coerce.number().int().positive().optional(),
  date_from: calendarDateValue.optional(),
  date_to: calendarDateValue.optional(),
  name: z.string().trim().max(200).optional(),
  location: z.string().trim().max(255).optional(),
  contact_person: z.string().trim().max(255).optional(),
  contact_number: z.string().trim().max(50).optional(),
  created_user: z.string().trim().max(200).optional(),
});

export type ListPlacementCompaniesQuery = z.infer<typeof ListPlacementCompaniesQuerySchema>;

export const CreatePlacementCompanySchema = z.object({
  name: z.string().trim().min(1, 'Company name is required').max(200),
  no_of_vaccancies: nullableVacancies,
  date: nullableCalendarDate,
  contact_person: z.preprocess(
    (value) => (value === '' ? null : value),
    z.string().trim().max(255).nullable().optional()
  ),
  contact_number: z.preprocess(
    (value) => (value === '' ? null : value),
    z.string().trim().max(50).nullable().optional()
  ),
  intership_program: optionalPositiveInt,
  email: nullableEmail,
  location: z.preprocess(
    (value) => (value === '' ? null : value),
    z.string().trim().max(255).nullable().optional()
  ),
  salary_package: z.preprocess(
    (value) => (value === '' ? null : value),
    z.string().trim().max(255).nullable().optional()
  ),
  job_description: nullableString,
  status: z.enum(['active', 'inactive', 'deleted']).optional().default('active'),
  created_by: optionalActorId,
  updated_by: optionalActorId,
  auth_status: z.enum(['pending', 'approved', 'rejected']).optional().default('pending'),
  auth_at: nullableDate,
  auth_by: optionalActorId,
});

export type CreatePlacementCompanyInput = z.infer<typeof CreatePlacementCompanySchema>;

export const UpdatePlacementCompanySchema = z.object({
  record_id: z.coerce.number().int().positive(),
  name: z.string().trim().min(1).max(200).nullable().optional(),
  no_of_vaccancies: nullableVacancies,
  date: nullableCalendarDate,
  contact_person: z.preprocess(
    (value) => (value === '' ? null : value),
    z.string().trim().max(255).nullable().optional()
  ),
  contact_number: z.preprocess(
    (value) => (value === '' ? null : value),
    z.string().trim().max(50).nullable().optional()
  ),
  intership_program: optionalPositiveInt,
  email: nullableEmail,
  location: z.preprocess(
    (value) => (value === '' ? null : value),
    z.string().trim().max(255).nullable().optional()
  ),
  salary_package: z.preprocess(
    (value) => (value === '' ? null : value),
    z.string().trim().max(255).nullable().optional()
  ),
  job_description: nullableString,
  status: z.enum(['active', 'inactive', 'deleted']).nullable().optional(),
  updated_by: optionalActorId,
  auth_status: z.enum(['pending', 'approved', 'rejected']).nullable().optional(),
  auth_at: nullableDate,
  auth_by: optionalActorId,
});

export type UpdatePlacementCompanyInput = z.infer<typeof UpdatePlacementCompanySchema>;

export const ApproveAuthStatusSchema = z.object({
  record_id: z.coerce.number().int().positive(),
  auth_status: z.enum(['pending', 'approved', 'rejected']),
  auth_by: optionalActorId,
  auth_at: z.coerce.date().optional(),
});

export type ApproveAuthStatusInput = z.infer<typeof ApproveAuthStatusSchema>;

export const SoftDeletePlacementCompanySchema = z.object({
  record_id: z.coerce.number().int().positive(),
  updated_by: optionalActorId,
});

export type SoftDeletePlacementCompanyInput = z.infer<typeof SoftDeletePlacementCompanySchema>;

export const AssignStudentToCompanySchema = z.object({
  record_id: z.coerce.number().int().positive(),
  student_id: z.coerce.number().int().positive(),
  remark: nullableString,
  remarks: nullableString,
  status: z
    .enum(['pending', 'scheduled', 'Placed', 'Rejected', 'No Response', 'Not Attended', 'hold'])
    .optional()
    .default('pending'),
});

export type AssignStudentToCompanyInput = z.infer<typeof AssignStudentToCompanySchema>;

export const ChangePlacementDetailStatusSchema = z
  .object({
    record_id: z.coerce.number().int().positive(),
    status: z.enum([
      'pending',
      'scheduled',
      'Placed',
      'Rejected',
      'No Response',
      'Not Attended',
      'hold',
    ]),
    updated_by: optionalActorId,
    interview_date: nullableCalendarDate,
    order: z.enum(['first', 'second', 'third']).optional().default('first'),
    remarks: nullableString,
  })
  .superRefine((data, ctx) => {
    if (data.status === 'scheduled' && !data.interview_date) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['interview_date'],
        message: 'The interview date is required when status is scheduled.',
      });
    }
  });

export type ChangePlacementDetailStatusInput = z.infer<typeof ChangePlacementDetailStatusSchema>;

export const FetchPlacementDetailsSchema = z.object({
  placement_company_id: z.coerce.number().int().positive(),
});

export type FetchPlacementDetailsInput = z.infer<typeof FetchPlacementDetailsSchema>;
