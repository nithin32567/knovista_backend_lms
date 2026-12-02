import { z } from 'zod';

const positiveInteger = z.union([z.number(), z.string().regex(/^\d+$/)])
  .pipe(z.coerce.number().int().positive().safe());

const date = z.union([
  z.string().date(),
  z.string().datetime({ offset: true }),
]).transform((value) => value.slice(0, 10)).pipe(z.string().date());

const requiredText = (max: number) => z.string().trim().min(1).max(max);

const batchFields = z.object({
  program_id: positiveInteger,
  section_id: positiveInteger,
  name: requiredText(255),
  no_of_interns: positiveInteger.pipe(z.number().max(2_147_483_647)),
  batch_type: requiredText(100),
  tutor_id: positiveInteger.nullable().optional(),
  quality_analyst_id: positiveInteger.nullable().optional(),
  placement_officer_id: positiveInteger.nullable().optional(),
  batch_start_date: date,
  batch_end_date: date,
  status: z.enum(['Active', 'Inactive']),
});

export const CreateBatchCatalogSchema = batchFields.refine(
  (input) => input.batch_end_date >= input.batch_start_date,
  { path: ['batch_end_date'], message: 'The batch end date must be on or after the batch start date.' },
);
export const UpdateBatchCatalogSchema = batchFields.partial();

export const BatchCatalogQuerySchema = z.object({
  name: requiredText(255).optional(),
  status: requiredText(30).optional(),
  batch_type: requiredText(100).optional(),
  tutor_id: positiveInteger.optional(),
  quality_analyst_id: positiveInteger.optional(),
  placement_officer_id: positiveInteger.optional(),
  program_id: positiveInteger.optional(),
  section_id: positiveInteger.optional(),
  batch_start_date: date.optional(),
  batch_end_date: date.optional(),
  page: positiveInteger.pipe(z.number().max(2_147_483_647)).optional(),
  per_page: positiveInteger.pipe(z.number().max(100)).optional(),
});

export const BatchCatalogIdSchema = z.object({ id: positiveInteger });
export const BatchRosterQuerySchema = z.object({ batch_id: positiveInteger });

export type CreateBatchCatalogInput = z.infer<typeof CreateBatchCatalogSchema>;
export type UpdateBatchCatalogInput = z.infer<typeof UpdateBatchCatalogSchema>;
export type BatchCatalogQuery = z.infer<typeof BatchCatalogQuerySchema>;
