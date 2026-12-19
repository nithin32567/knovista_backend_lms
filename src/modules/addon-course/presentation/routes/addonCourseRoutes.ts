import { Router, Request, Response, NextFunction } from 'express';
import { prisma } from '../../../../config/database';
import { authenticate } from '../../../../shared/middleware/authenticate';
import { requireRole } from '../../../../shared/middleware/requireRole';
import {
  validateParams,
  validateQuery,
  validateRequest,
} from '../../../../shared/middleware/validateRequest';
import { handleAddonCourseUpload } from '../../../../shared/middleware/uploadMiddleware';
import { PrismaAddonCourseRepository } from '../../infrastructure/persistence/PrismaAddonCourseRepository';
import { ListAddonCoursesUseCase } from '../../application/use-cases/ListAddonCoursesUseCase';
import { GetAddonCourseUseCase } from '../../application/use-cases/GetAddonCourseUseCase';
import { CreateAddonCourseUseCase } from '../../application/use-cases/CreateAddonCourseUseCase';
import { UpdateAddonCourseUseCase } from '../../application/use-cases/UpdateAddonCourseUseCase';
import { DeleteAddonCourseUseCase } from '../../application/use-cases/DeleteAddonCourseUseCase';
import { AddAddonCourseVideosUseCase } from '../../application/use-cases/AddAddonCourseVideosUseCase';
import { ListAddonCourseVideosUseCase } from '../../application/use-cases/ListAddonCourseVideosUseCase';
import { UpdateAddonCourseVideoUseCase } from '../../application/use-cases/UpdateAddonCourseVideoUseCase';
import { DeleteAddonCourseVideoUseCase } from '../../application/use-cases/DeleteAddonCourseVideoUseCase';
import { ListAddonCourseStudentsUseCase } from '../../application/use-cases/ListAddonCourseStudentsUseCase';
import { ListStudentAddonCoursesUseCase } from '../../application/use-cases/ListStudentAddonCoursesUseCase';
import { StartStudentAddonCourseUseCase } from '../../application/use-cases/StartStudentAddonCourseUseCase';
import { GetStudentAddonCourseVideosUseCase } from '../../application/use-cases/GetStudentAddonCourseVideosUseCase';
import { CompleteAddonCourseVideoUseCase } from '../../application/use-cases/CompleteAddonCourseVideoUseCase';
import {
  AddAddonCourseVideosSchema,
  CompleteAddonCourseVideoSchema,
  CourseAndVideoIdParamSchema,
  CourseIdParamSchema,
  CreateAddonCourseSchema,
  ListAddonCourseStudentsQuerySchema,
  ListAddonCourseVideosQuerySchema,
  ListAddonCoursesQuerySchema,
  ListStudentAddonCoursesQuerySchema,
  UpdateAddonCourseSchema,
  UpdateAddonCourseVideoSchema,
} from '../../application/dto/AddonCourseDTO';
import { AddonCourseController } from '../controllers/AddonCourseController';

function unwrapSingleVideoPayload(req: Request, _res: Response, next: NextFunction): void {
  const body = req.body as Record<string, unknown> | undefined;
  if (!body || typeof body !== 'object') {
    next();
    return;
  }

  const fields = ['title', 'description', 'dyntube_video_id', 'duration', 'priority', 'status'];
  const hasFlatField = fields.some((field) => body[field] !== undefined);
  if (hasFlatField) {
    next();
    return;
  }

  const videos = body['videos'];
  let firstEntry: Record<string, unknown> | undefined;

  if (Array.isArray(videos) && videos.length > 0 && typeof videos[0] === 'object' && videos[0] !== null) {
    firstEntry = videos[0] as Record<string, unknown>;
  } else if (videos && typeof videos === 'object') {
    const firstKey = Object.keys(videos)[0];
    if (firstKey !== undefined) {
      const candidate = (videos as Record<string, unknown>)[firstKey];
      if (candidate && typeof candidate === 'object') {
        firstEntry = candidate as Record<string, unknown>;
      }
    }
  }

  if (firstEntry) {
    for (const field of fields) {
      if (firstEntry[field] !== undefined) {
        body[field] = firstEntry[field];
      }
    }
    delete body['videos'];
  }

  next();
}

export function createAddonCourseRouter(): Router {
  const router = Router();
  const repo = new PrismaAddonCourseRepository(prisma);
  const manageAddonCourses = requireRole(['Admin', 'Team Lead']);

  const controller = new AddonCourseController(
    new ListAddonCoursesUseCase(repo),
    new GetAddonCourseUseCase(repo),
    new CreateAddonCourseUseCase(repo),
    new UpdateAddonCourseUseCase(repo),
    new DeleteAddonCourseUseCase(repo),
    new AddAddonCourseVideosUseCase(repo),
    new ListAddonCourseVideosUseCase(repo),
    new UpdateAddonCourseVideoUseCase(repo),
    new DeleteAddonCourseVideoUseCase(repo),
    new ListAddonCourseStudentsUseCase(repo),
    new ListStudentAddonCoursesUseCase(repo),
    new StartStudentAddonCourseUseCase(repo),
    new GetStudentAddonCourseVideosUseCase(repo),
    new CompleteAddonCourseVideoUseCase(repo)
  );

  router.get(
    '/addon-courses',
    authenticate('institution_user'),
    validateQuery(ListAddonCoursesQuerySchema),
    controller.index
  );

  router.post(
    '/addon-courses',
    authenticate('institution_user'),
    manageAddonCourses,
    handleAddonCourseUpload,
    validateRequest(CreateAddonCourseSchema),
    controller.store
  );

  router.get(
    '/addon-courses/:id',
    authenticate('institution_user'),
    validateParams(CourseIdParamSchema),
    controller.show
  );

  router.post(
    '/addon-courses/:id/update',
    authenticate('institution_user'),
    manageAddonCourses,
    validateParams(CourseIdParamSchema),
    handleAddonCourseUpload,
    validateRequest(UpdateAddonCourseSchema),
    controller.update
  );

  router.post(
    '/addon-courses/:id/videos',
    authenticate('institution_user'),
    manageAddonCourses,
    validateParams(CourseIdParamSchema),
    handleAddonCourseUpload,
    validateRequest(AddAddonCourseVideosSchema),
    controller.addVideos
  );

  router.get(
    '/addon-courses/:id/videos',
    authenticate('institution_user'),
    validateParams(CourseIdParamSchema),
    validateQuery(ListAddonCourseVideosQuerySchema),
    controller.listVideos
  );

  router.put(
    '/addon-courses/:id/videos/:videoId',
    authenticate('institution_user'),
    manageAddonCourses,
    validateParams(CourseAndVideoIdParamSchema),
    handleAddonCourseUpload,
    unwrapSingleVideoPayload,
    validateRequest(UpdateAddonCourseVideoSchema),
    controller.updateVideo
  );

  router.get(
    '/addon-courses/:id/students',
    authenticate('institution_user'),
    validateParams(CourseIdParamSchema),
    validateQuery(ListAddonCourseStudentsQuerySchema),
    controller.students
  );

  router.delete(
    '/addon-courses/:id',
    authenticate('institution_user'),
    manageAddonCourses,
    validateParams(CourseIdParamSchema),
    controller.destroy
  );

  router.delete(
    '/addon-courses/:id/videos/:videoId',
    authenticate('institution_user'),
    manageAddonCourses,
    validateParams(CourseAndVideoIdParamSchema),
    controller.destroyVideo
  );

  router.get(
    '/student/addon-courses',
    authenticate('student'),
    validateQuery(ListStudentAddonCoursesQuerySchema),
    controller.studentIndex
  );

  router.post(
    '/student/addon-courses/:id/start',
    authenticate('student'),
    validateParams(CourseIdParamSchema),
    controller.studentStart
  );

  router.get(
    '/student/addon-courses/:id/videos',
    authenticate('student'),
    validateParams(CourseIdParamSchema),
    controller.studentVideos
  );

  router.post(
    '/addon-courses/videos/complete',
    authenticate('any'),
    validateRequest(CompleteAddonCourseVideoSchema),
    controller.completeVideo
  );

  return router;
}

