import { z } from 'zod';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function parseUtcCalendarDate(value: string): Date | null {
  const trimmed = value.trim();
  const datePart = DATE_PATTERN.test(trimmed) ? trimmed : trimmed.split('T')[0] ?? '';

  if (!DATE_PATTERN.test(datePart)) {
    return null;
  }

  const parsed = new Date(`${datePart}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  if (parsed.toISOString().slice(0, 10) !== datePart) {
    return null;
  }

  return parsed;
}

const optionalDateField = z.preprocess(
  (val) => (val === '' || val === null || val === undefined ? null : val),
  z
    .string()
    .trim()
    .refine((val) => parseUtcCalendarDate(val) !== null, {
      message: 'Must be a valid date in YYYY-MM-DD format',
    })
    .nullable()
);

const updateDateField = z.preprocess(
  (val) => (val === '' || val === undefined ? undefined : val),
  z
    .string()
    .trim()
    .refine((val) => parseUtcCalendarDate(val) !== null, {
      message: 'Must be a valid date in YYYY-MM-DD format',
    })
    .nullable()
    .optional()
);

export const PosterIdParamSchema = z.object({
  id: z.string().regex(/^[0-9]+$/, 'Poster id must be a positive integer').pipe(z.coerce.number().int().positive()),
});

export const ListPostersQuerySchema = z.object({
  status: z.preprocess(
    (val) => (val === '' || val === null || val === undefined ? undefined : String(val).trim().toLowerCase()),
    z.enum(['active', 'inactive']).optional()
  ),
});

export const CreatePosterSchema = z
  .object({
    title: z.string().trim().min(1, 'Title is required').max(255, 'Title must be at most 255 characters'),
    start_date: optionalDateField,
    end_date: optionalDateField,
    status: z.preprocess(
      (val) => (val === '' || val === null || val === undefined ? 'active' : String(val).trim().toLowerCase()),
      z.enum(['active', 'inactive'])
    ),
  })
  .superRefine((data, ctx) => {
    if (data.start_date && data.end_date) {
      const start = parseUtcCalendarDate(data.start_date);
      const end = parseUtcCalendarDate(data.end_date);
      if (start && end && end.getTime() < start.getTime()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['end_date'],
          message: 'End date must be on or after start date',
        });
      }
    }
  });

export const UpdatePosterSchema = z
  .object({
    title: z.preprocess(
      (val) => (val === '' || val === null || val === undefined ? undefined : val),
      z.string().trim().min(1, 'Title cannot be empty').max(255, 'Title must be at most 255 characters').optional()
    ),
    start_date: updateDateField,
    end_date: updateDateField,
    status: z.preprocess(
      (val) => (val === '' || val === null || val === undefined ? undefined : String(val).trim().toLowerCase()),
      z.enum(['active', 'inactive']).optional()
    ),
  })
  .superRefine((data, ctx) => {
    if (data.start_date && data.end_date) {
      const start = parseUtcCalendarDate(data.start_date);
      const end = parseUtcCalendarDate(data.end_date);
      if (start && end && end.getTime() < start.getTime()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['end_date'],
          message: 'End date must be on or after start date',
        });
      }
    }
  });

export type PosterIdParam = z.infer<typeof PosterIdParamSchema>;
export type ListPostersQuery = z.infer<typeof ListPostersQuerySchema>;
export type CreatePosterInput = z.infer<typeof CreatePosterSchema>;
export type UpdatePosterInput = z.infer<typeof UpdatePosterSchema>;

