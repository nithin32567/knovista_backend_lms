import { z } from 'zod';

export const CertificateTypesQuerySchema = z.object({
  status: z.enum(['active', 'inactive', 'deleted']).optional(),
});

export type CertificateTypesQueryInput = z.infer<typeof CertificateTypesQuerySchema>;

export const CertificateIdParamSchema = z.object({
  id: z.coerce.number().int().positive('Valid certificate ID required'),
});

export type CertificateIdParamInput = z.infer<typeof CertificateIdParamSchema>;

export const ListCertificatesQuerySchema = z.object({
  student_id: z.coerce.number().int().positive().optional(),
  student_section_id: z.coerce.number().int().positive().optional(),
  certificate_type_id: z.coerce.number().int().positive().optional(),
  status: z
    .enum(['pending', 'active', 'generated', 'sent', 'inactive', 'deleted'])
    .optional(),
  batch_name: z.string().max(255).optional(),
  program_name: z.string().max(255).optional(),
  login_status: z
    .preprocess((val) => {
      if (val === 'true' || val === true || val === '1' || val === 1) return true;
      if (val === 'false' || val === false || val === '0' || val === 0) return false;
      return undefined;
    }, z.boolean().optional())
    .optional(),
  keyword: z.string().max(255).optional(),
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(200).default(50),
});

export type ListCertificatesQueryInput = z.infer<typeof ListCertificatesQuerySchema>;

export const CreateCertificateSchema = z.object({
  student_section_id: z.coerce
    .number()
    .int()
    .positive('Valid student section ID is required'),
  certificate_type_id: z.coerce
    .number()
    .int()
    .positive('Valid certificate type ID is required'),
  start_date: z
    .string()
    .trim()
    .refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid start_date')
    .optional()
    .nullable(),
  end_date: z
    .string()
    .trim()
    .refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid end_date')
    .optional()
    .nullable(),
  is_placement_needed: z
    .preprocess((val) => {
      if (val === true || val === 1 || val === '1' || val === 'true') return true;
      if (val === false || val === 0 || val === '0' || val === 'false') return false;
      return val;
    }, z.boolean())
    .optional()
    .default(false),
});

export type CreateCertificateInput = z.infer<typeof CreateCertificateSchema>;

export const SendCertificateEmailSchema = z.object({
  certificate_id: z.coerce
    .number()
    .int()
    .positive('Valid certificate ID is required'),
  message: z.string().optional().nullable(),
});

export type SendCertificateEmailInput = z.infer<typeof SendCertificateEmailSchema>;

