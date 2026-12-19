import { z } from 'zod';

const optionalNonEmptyString = z.preprocess(
  (val) => (val === '' || val === null ? undefined : val),
  z.string().trim().min(1).max(255).optional()
);

const optionalNullableText = z.preprocess(
  (val) => (val === undefined ? undefined : val === '' ? null : val),
  z.string().nullable().optional()
);

const optionalInt = z.preprocess(
  (val) => (val === '' || val === null || val === undefined ? undefined : val),
  z.coerce.number().int().optional()
);

const optionalNonNegativeInt = z.preprocess(
  (val) => (val === '' || val === null || val === undefined ? undefined : val),
  z.coerce.number().int().min(0).optional()
);

const optionalPositiveInt = z.preprocess(
  (val) => (val === '' || val === null || val === undefined ? undefined : val),
  z.coerce.number().int().positive().optional()
);

const normalizeVideosArray = (val: unknown): unknown => {
  if (val === undefined) {
    return undefined;
  }
  if (Array.isArray(val)) {
    return val;
  }
  if (typeof val === 'object' && val !== null) {
    return Object.keys(val)
      .sort((a, b) => Number(a) - Number(b))
      .map((key) => (val as Record<string, unknown>)[key]);
  }
  return val;
};

export const CourseIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const CourseAndVideoIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
  videoId: z.coerce.number().int().positive(),
});

export const ListAddonCoursesQuerySchema = z.object({
  name: optionalNonEmptyString,
  status: z.preprocess(
    (val) => (val === '' || val === null ? undefined : val),
    z.enum(['Active', 'Inactive', 'Deleted']).optional()
  ),
  per_page: z.coerce.number().int().min(1).max(100).default(15),
  page: z.coerce.number().int().min(1).default(1),
});

export const ListStudentAddonCoursesQuerySchema = z.object({
  name: optionalNonEmptyString,
  per_page: z.coerce.number().int().min(1).max(100).default(15),
  page: z.coerce.number().int().min(1).default(1),
});

export const ListAddonCourseVideosQuerySchema = z.object({
  title: optionalNonEmptyString,
  status: z.preprocess(
    (val) => (val === '' || val === null ? undefined : val),
    z.enum(['Active', 'Inactive']).optional()
  ),
  per_page: z.coerce.number().int().min(1).max(100).default(15),
  page: z.coerce.number().int().min(1).default(1),
});

export const ListAddonCourseStudentsQuerySchema = z.object({
  search: optionalNonEmptyString,
  status: z.preprocess(
    (val) => (val === '' || val === null ? undefined : val),
    z.enum(['in_progress', 'completed']).optional()
  ),
  per_page: z.coerce.number().int().min(1).max(100).default(15),
  page: z.coerce.number().int().min(1).default(1),
});

export const CreateAddonCourseSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(255),
  description: optionalNullableText,
  status: z.preprocess(
    (val) => (val === '' || val === null || val === undefined ? 'Active' : val),
    z.enum(['Active', 'Inactive'])
  ),
});

export const VideoItemSchema = z.object({
  id: optionalPositiveInt,
  title: z.string().trim().min(1, 'Video title is required').max(255),
  description: optionalNullableText,
  dyntube_video_id: z.string().trim().min(1, 'dyntube_video_id is required').max(255),
  duration: optionalNonNegativeInt,
  priority: optionalInt,
  status: z.preprocess(
    (val) => (val === '' || val === null || val === undefined ? 'Active' : val),
    z.enum(['Active', 'Inactive'])
  ),
});

export const UpdateAddonCourseSchema = z.object({
  name: optionalNonEmptyString,
  description: optionalNullableText,
  status: z.preprocess(
    (val) => (val === '' || val === null ? undefined : val),
    z.enum(['Active', 'Inactive', 'Deleted']).optional()
  ),
  videos: z.preprocess(normalizeVideosArray, z.array(VideoItemSchema).optional()),
});

export const AddAddonCourseVideosSchema = z.object({
  videos: z.preprocess(
    normalizeVideosArray,
    z.array(VideoItemSchema).min(1, 'At least one video is required')
  ),
});

export const UpdateAddonCourseVideoSchema = z.object({
  title: optionalNonEmptyString,
  description: optionalNullableText,
  dyntube_video_id: optionalNonEmptyString,
  duration: optionalNonNegativeInt,
  priority: optionalInt,
  status: z.preprocess(
    (val) => (val === '' || val === null ? undefined : val),
    z.enum(['Active', 'Inactive']).optional()
  ),
});

export const CompleteAddonCourseVideoSchema = z.object({
  student_id: z.coerce.number().int().positive(),
  addon_course_id: z.coerce.number().int().positive(),
  addon_course_video_id: z.coerce.number().int().positive(),
});

export type ListAddonCoursesQuery = z.infer<typeof ListAddonCoursesQuerySchema>;
export type ListStudentAddonCoursesQuery = z.infer<typeof ListStudentAddonCoursesQuerySchema>;
export type ListAddonCourseVideosQuery = z.infer<typeof ListAddonCourseVideosQuerySchema>;
export type ListAddonCourseStudentsQuery = z.infer<typeof ListAddonCourseStudentsQuerySchema>;
export type CreateAddonCourseInput = z.infer<typeof CreateAddonCourseSchema>;
export type UpdateAddonCourseInput = z.infer<typeof UpdateAddonCourseSchema>;
export type AddAddonCourseVideosInput = z.infer<typeof AddAddonCourseVideosSchema>;
export type UpdateAddonCourseVideoInput = z.infer<typeof UpdateAddonCourseVideoSchema>;
export type CompleteAddonCourseVideoInput = z.infer<typeof CompleteAddonCourseVideoSchema>;

