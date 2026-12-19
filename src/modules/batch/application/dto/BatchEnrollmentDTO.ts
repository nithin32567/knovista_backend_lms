import { z } from 'zod';

const positiveInteger = z.union([z.number(), z.string().trim().regex(/^\d+$/)])
  .pipe(z.coerce.number().int().positive().safe());

const dateInput = z.union([
  z.string().date(),
  z.string().datetime({ offset: true }),
]).transform((value) => value.slice(0, 10)).pipe(z.string().date());

const optionalNullableDate = z.preprocess(
  (value) => (value === '' ? null : value),
  dateInput.nullable().optional(),
);

const assignmentStatusMap: Readonly<Record<string, 'Active' | 'Inactive' | 'Completed'>> = {
  active: 'Active',
  inactive: 'Inactive',
  completed: 'Completed',
};

const assignmentStatus = z.string().trim()
  .transform((value) => assignmentStatusMap[value.toLowerCase()])
  .pipe(z.enum(['Active', 'Inactive', 'Completed'], {
    errorMap: () => ({ message: 'Status must be active, inactive, or completed.' }),
  }));

const selfPlacedValue = z.string().trim()
  .transform((value) => value.toLowerCase())
  .pipe(z.enum(['yes', 'no'], {
    errorMap: () => ({ message: 'self_placed must be yes or no.' }),
  }));

export const AssignStudentSectionSchema = z.object({
  student_id: positiveInteger,
  section_id: positiveInteger,
  batch_id: positiveInteger,
  expected_start_date: optionalNullableDate,
  expected_end_date: optionalNullableDate,
  status: assignmentStatus,
}).refine(
  (input) => !input.expected_start_date || !input.expected_end_date || input.expected_end_date >= input.expected_start_date,
  {
    path: ['expected_end_date'],
    message: 'The expected end date must be on or after the expected start date.',
  },
);

export const RemoveBatchStudentParamsSchema = z.object({
  batch_id: positiveInteger,
  student_id: positiveInteger,
});

export const StudentsBySectionQuerySchema = z.object({
  section_id: positiveInteger,
});

export const UpdateExpectedEndDateSchema = z.object({
  student_section_id: positiveInteger,
  expected_end_date: dateInput,
});

export const StudentMentorsSchema = z.object({
  student_id: positiveInteger,
});

export const MarkSelfPlacedSchema = z.object({
  student_id: positiveInteger,
  self_placed: selfPlacedValue,
  student_section_id: positiveInteger.optional(),
  updated_by: positiveInteger.optional(),
  updated_at: dateInput.optional(),
});

export type AssignStudentSectionInput = z.infer<typeof AssignStudentSectionSchema>;
export type RemoveBatchStudentParams = z.infer<typeof RemoveBatchStudentParamsSchema>;
export type StudentsBySectionQuery = z.infer<typeof StudentsBySectionQuerySchema>;
export type UpdateExpectedEndDateInput = z.infer<typeof UpdateExpectedEndDateSchema>;
export type StudentMentorsInput = z.infer<typeof StudentMentorsSchema>;
export type MarkSelfPlacedInput = z.infer<typeof MarkSelfPlacedSchema>;

