import { NextFunction, Request, Response, Router } from 'express';
import { prisma } from '../../../../config/database';
import { env } from '../../../../config/env';
import { UnauthorizedError } from '../../../../shared/errors/UnauthorizedError';
import { authenticate } from '../../../../shared/middleware/authenticate';
import {
  validateParams,
  validateQuery,
} from '../../../../shared/middleware/validateRequest';
import { GetRolePermissionsUseCase } from '../../../users/application/use-cases/GetRolePermissionsUseCase';
import { getAssignedStudentIdsForStaff } from '../../../welfare/application/services/WelfareAccessService';
import {
  StudentCvDetailsQuerySchema,
  StudentCvIdParamSchema,
} from '../../application/dto/StudentCvDTO';
import {
  StudentCvAccessPolicy,
  StudentCvPermission,
} from '../../application/services/StudentCvAccessPolicy';
import { GetStudentCvDetailsUseCase } from '../../application/use-cases/GetStudentCvDetailsUseCase';
import {
  DeleteStudentCvUseCase,
  GetStudentCvFileUseCase,
  UploadStudentCvUseCase,
} from '../../application/use-cases/StudentCvFileUseCases';
import { PrismaStudentCvRepository } from '../../infrastructure/persistence/PrismaStudentCvRepository';
import {
  handleStudentCvUpload,
  STUDENT_CV_STORAGE_ROOT,
  StudentCvController,
} from '../controllers/StudentCvController';

function requireCvPermission(accessPolicy: StudentCvAccessPolicy, permissions: StudentCvPermission[]) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        next(new UnauthorizedError('Authentication required'));
        return;
      }
      await accessPolicy.requireAnyPermission(
        { id: req.user.id, type: req.user.type, role: req.user.role },
        permissions
      );
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function createStudentCvRouter(): Router {
  const router = Router();
  const repository = new PrismaStudentCvRepository(prisma, env.APP_URL);
  const accessPolicy = new StudentCvAccessPolicy(
    new GetRolePermissionsUseCase(),
    (userId, role) => getAssignedStudentIdsForStaff(prisma, userId, role)
  );

  const controller = new StudentCvController(
    new GetStudentCvDetailsUseCase(repository, accessPolicy),
    new UploadStudentCvUseCase(repository, accessPolicy, env.APP_URL, STUDENT_CV_STORAGE_ROOT),
    new GetStudentCvFileUseCase(repository, accessPolicy, env.APP_URL, STUDENT_CV_STORAGE_ROOT),
    new DeleteStudentCvUseCase(repository, accessPolicy, STUDENT_CV_STORAGE_ROOT)
  );

  router.get(
    '/student-cv/details',
    authenticate('institution_user'),
    validateQuery(StudentCvDetailsQuerySchema),
    controller.details
  );

  router.post(
    '/student-cv/:id/cv',
    authenticate('institution_user'),
    validateParams(StudentCvIdParamSchema),
    requireCvPermission(accessPolicy, ['cv.create', 'cv.edit']),
    handleStudentCvUpload,
    controller.upload
  );

  router.get(
    '/student-cv/:id/cv',
    authenticate('institution_user'),
    validateParams(StudentCvIdParamSchema),
    controller.download
  );

  router.delete(
    '/student-cv/:id/cv',
    authenticate('institution_user'),
    validateParams(StudentCvIdParamSchema),
    controller.delete
  );

  return router;
}

