import { z } from 'zod';

const optionalTrimmedString = z.preprocess((val) => {
  if (val === undefined || val === null) {
    return undefined;
  }
  const str = String(val).trim();
  return str === '' ? undefined : str;
}, z.string().max(255).optional());

export const StudentCvDetailsQuerySchema = z.object({
  certificate_status: optionalTrimmedString,
  cv: z.preprocess((val) => {
    if (val === undefined || val === null || val === '') {
      return undefined;
    }
    return String(val).trim();
  }, z.enum(['null', 'not_null']).optional()),
  has_cv: z.preprocess((val) => {
    if (val === undefined || val === null || val === '') {
      return undefined;
    }
    if (val === true || val === 'true' || val === '1') {
      return true;
    }
    if (val === false || val === 'false' || val === '0') {
      return false;
    }
    return val;
  }, z.boolean().optional()),
  student_name: optionalTrimmedString,
  email: optionalTrimmedString,
  section_id: z.preprocess((val) => {
    if (val === undefined || val === null || val === '') {
      return undefined;
    }
    return Number(val);
  }, z.number().int().positive('section_id must be a positive integer').optional()),
});

export type StudentCvDetailsQueryInput = z.infer<typeof StudentCvDetailsQuerySchema>;

export const StudentCvIdParamSchema = z.object({
  id: z.coerce.number().int().positive('Valid student ID is required'),
});

export type StudentCvIdParamInput = z.infer<typeof StudentCvIdParamSchema>;

