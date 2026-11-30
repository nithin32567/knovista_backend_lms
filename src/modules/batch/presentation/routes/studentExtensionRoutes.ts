import { Router } from 'express';
import { prisma } from '../../../../config/database';
import { authenticate } from '../../../../shared/middleware/authenticate';
import { requireRole } from '../../../../shared/middleware/requireRole';
import { validateRequest } from '../../../../shared/middleware/validateRequest';
import { CreateExtensionSchema, UpdateExtensionSchema } from '../../application/dto/ProgramExtensionDTO';
import { ExtensionSourceSchema, StaffExtensionFiltersSchema, StudentExtensionIdSchema } from '../../application/dto/StudentExtensionRequestDTO';
import { StudentExtensionUseCases } from '../../application/use-cases/extensions/StudentExtensionUseCases';
import { PrismaStudentExtensionRequestRepository } from '../../infrastructure/persistence/PrismaStudentExtensionRequestRepository';
import { ProgramExtensionController } from '../controllers/ProgramExtensionController';
import { StudentExtensionController } from '../controllers/StudentExtensionController';

export function createStudentExtensionRouter(staffExtensions: ProgramExtensionController): Router {
  const router = Router();
  const controller = new StudentExtensionController(new StudentExtensionUseCases(new PrismaStudentExtensionRequestRepository(prisma)));
  const manageEnrollment = requireRole(['Admin', 'Team Lead']);

  router.post('/program-extensions', authenticate('any'), (req, res, next) => {
    if (req.user?.type === 'student') return controller.submit(req, res, next);
    next();
  }, manageEnrollment, validateRequest(CreateExtensionSchema), staffExtensions.store);

  router.get('/student/program-extensions', authenticate('student'), controller.studentIndex);

  router.get('/program-extensions', authenticate('institution_user'), (req, res, next) => {
    const { source } = ExtensionSourceSchema.parse(req.query);
    const { student_section_id: sectionId, status } = req.query;
    const staffFilters = sectionId !== undefined || status === 'Pending' || status === 'Approved' || status === 'Rejected';
    if (source === 'staff' || (source === undefined && staffFilters)) {
      StaffExtensionFiltersSchema.parse(req.query);
      return staffExtensions.index(req, res, next);
    }
    return controller.staffIndex(req, res, next);
  });

  router.post('/program-extensions/:id/change-status', authenticate('institution_user'), (req, res, next) => {
    const { source } = ExtensionSourceSchema.parse(req.query);
    StudentExtensionIdSchema.parse(req.params);
    const body: unknown = req.body;
    const status = typeof body === 'object' && body !== null && 'status' in body ? body.status : undefined;
    if (source === 'staff' || (source === undefined && (status === 'Approved' || status === 'Rejected'))) {
      next();
      return;
    }
    return controller.review(req, res, next);
  }, manageEnrollment, validateRequest(UpdateExtensionSchema), staffExtensions.update);

  return router;
}
