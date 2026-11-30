import { z } from 'zod';
import { STUDENT_EXTENSION_STATUSES } from '../../domain/entities/StudentExtensionRequest';

export const ExtensionIdInput = z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)])
  .pipe(z.number().int().positive().safe());

export const StudentExtensionCreateSchema = z.object({ batch_id: ExtensionIdInput });
export const StudentExtensionIdSchema = z.object({ id: ExtensionIdInput });
export const StudentExtensionReviewSchema = z.object({ status: z.enum(['accepted', 'rejected', 'completed']) });
export const StudentExtensionFiltersSchema = z.object({
  student_id: ExtensionIdInput.optional(),
  batch_id: ExtensionIdInput.optional(),
  status: z.enum(STUDENT_EXTENSION_STATUSES).optional(),
});

export const ExtensionSourceSchema = z.object({ source: z.enum(['student', 'staff']).optional() });
export const StaffExtensionFiltersSchema = z.object({
  student_section_id: ExtensionIdInput.optional(),
  status: z.string().trim().min(1).max(30).optional(),
});
