import { z } from 'zod';

export const ListPlacementTypesQuerySchema = z.object({
  status: z.string().trim().min(1).max(20).optional(),
});

export type ListPlacementTypesQuery = z.infer<typeof ListPlacementTypesQuerySchema>;

export const SavePlacementFeedbackSchema = z.object({
  student_id: z.coerce.number().int().positive(),
  student_section_id: z.coerce.number().int().positive(),
  placement_type_id: z.coerce.number().int().positive(),
  feedback: z.preprocess(
    (value) => (value === '' ? null : value),
    z.string().max(5000).nullable().optional()
  ),
});

export type SavePlacementFeedbackInput = z.infer<typeof SavePlacementFeedbackSchema>;

export const ListPlacementFeedbacksQuerySchema = z.object({
  student_section_id: z.coerce.number().int().positive().optional(),
});

export const StudentSectionIdParamSchema = z.object({
  student_section_id: z.coerce.number().int().positive(),
});

export const FeedbackIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const SendPlacementEmailSchema = z.object({
  placement_id: z.coerce.number().int().positive(),
});

export type SendPlacementEmailInput = z.infer<typeof SendPlacementEmailSchema>;

export const PlacementOfficerStudentsQuerySchema = z.object({
  placement_officer_id: z.coerce.number().int().positive().optional(),
  quality_analyst_id: z.coerce.number().int().positive().optional(),
  batch_id: z.coerce.number().int().positive().optional(),
});

export type PlacementOfficerStudentsQuery = z.infer<typeof PlacementOfficerStudentsQuerySchema>;

