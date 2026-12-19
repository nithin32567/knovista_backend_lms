import { z } from 'zod';

const positiveIdString = z
  .string()
  .regex(/^[0-9]+$/, 'Must be a valid positive integer')
  .pipe(z.coerce.number().int().positive().safe());

const positiveIdValue = z
  .union([z.number(), z.string().regex(/^[0-9]+$/, 'Must be a valid positive integer')])
  .pipe(z.coerce.number().int().positive().safe());

const optionalPositiveIdValue = z
  .union([z.number(), z.string().regex(/^[0-9]+$/, 'Must be a valid positive integer')])
  .pipe(z.coerce.number().int().positive().safe())
  .optional();

export const ListStudentTicketsQuerySchema = z.object({
  student_id: positiveIdString.optional(),
});

export const ListStaffTicketsQuerySchema = ListStudentTicketsQuerySchema.extend({
  status: z.string().trim().min(1).max(255).optional(),
  forwarded_to: positiveIdString.optional(),
});

export const TicketIdParamSchema = z.object({
  id: positiveIdString,
});

export const CreateTicketBodySchema = z.object({
  student_id: optionalPositiveIdValue,
  title: z.string().trim().min(1, 'Title is required').max(255),
  description: z.string().trim().min(1, 'Description is required').max(5000),
});

export const AssignTicketBodySchema = z.object({
  forwarded_to: positiveIdValue,
  assigned_by: optionalPositiveIdValue,
});

export const ReplyTicketBodySchema = z.object({
  replied_comment: z.string().trim().min(1, 'Reply comment is required').max(5000),
  replied_by: optionalPositiveIdValue,
});

export const CloseTicketBodySchema = z.object({
  ticket_id: positiveIdValue,
  closed_by: optionalPositiveIdValue,
});

export const TicketAttachmentParamSchema = z.object({
  id: positiveIdString,
  directory: z.enum(['attachments', 'reply_attachments']),
  filename: z
    .string()
    .min(1)
    .max(255)
    .refine(
      (value) => value !== '.' && value !== '..' && !value.includes('/') && !value.includes('\\') && !value.includes('\0'),
      'Invalid attachment filename'
    ),
});

export type ListStudentTicketsQueryInput = z.infer<typeof ListStudentTicketsQuerySchema>;
export type ListStaffTicketsQueryInput = z.infer<typeof ListStaffTicketsQuerySchema>;
export type TicketIdParamInput = z.infer<typeof TicketIdParamSchema>;
export type CreateTicketBodyInput = z.infer<typeof CreateTicketBodySchema>;
export type AssignTicketBodyInput = z.infer<typeof AssignTicketBodySchema>;
export type ReplyTicketBodyInput = z.infer<typeof ReplyTicketBodySchema>;
export type CloseTicketBodyInput = z.infer<typeof CloseTicketBodySchema>;
export type TicketAttachmentParamInput = z.infer<typeof TicketAttachmentParamSchema>;

