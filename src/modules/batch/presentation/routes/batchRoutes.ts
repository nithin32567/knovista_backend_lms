import { requireRole } from '../../../../shared/middleware/requireRole';
import { Router } from 'express';
import { env } from '../../../../config/env';
import { prisma } from '../../../../config/database';
import { logger } from '../../../../config/logger';
import { PrismaBatchRepository } from '../../infrastructure/persistence/PrismaBatchRepository';
import { PrismaBatchEnrollmentRepository } from '../../infrastructure/persistence/PrismaBatchEnrollmentRepository';
import { LoggingEnrollmentOnboardingNotifier } from '../../infrastructure/notifications/LoggingEnrollmentOnboardingNotifier';
import { PrismaStudentCourseRepository } from '../../infrastructure/persistence/PrismaStudentCourseRepository';
import { PrismaStudentSectionRepository } from '../../infrastructure/persistence/PrismaStudentSectionRepository';
import { PrismaProgramExtensionRepository } from '../../infrastructure/persistence/PrismaProgramExtensionRepository';

import { ListBatchesUseCase } from '../../application/use-cases/batches/ListBatchesUseCase';
import { CreateBatchUseCase } from '../../application/use-cases/batches/CreateBatchUseCase';
import { GetBatchUseCase } from '../../application/use-cases/batches/GetBatchUseCase';
import { BatchController } from '../controllers/BatchController';
import { BatchCatalogController } from '../controllers/BatchCatalogController';
import { BatchCatalogUseCases } from '../../application/use-cases/batches/BatchCatalogUseCases';
import { BatchAccessPolicy } from '../../application/use-cases/batches/BatchAccessPolicy';
import { GetRolePermissionsUseCase } from '../../../users/application/use-cases/GetRolePermissionsUseCase';

import { ListStudentSectionsUseCase } from '../../application/use-cases/enrollments/ListStudentSectionsUseCase';
import { CreateStudentSectionUseCase } from '../../application/use-cases/enrollments/CreateStudentSectionUseCase';
import { GetStudentSectionUseCase } from '../../application/use-cases/enrollments/GetStudentSectionUseCase';
import { UpdateStudentSectionUseCase } from '../../application/use-cases/enrollments/UpdateStudentSectionUseCase';
import { DeleteStudentSectionUseCase } from '../../application/use-cases/enrollments/DeleteStudentSectionUseCase';
import { GetStudentMyBatchesUseCase } from '../../application/use-cases/enrollments/GetStudentMyBatchesUseCase';
import { GetStudentBatchModulesUseCase } from '../../application/use-cases/enrollments/GetStudentBatchModulesUseCase';
import { GetStudentCoursesUseCase } from '../../application/use-cases/enrollments/GetStudentCoursesUseCase';
import { AssignStudentToBatchUseCase } from '../../application/use-cases/enrollments/AssignStudentToBatchUseCase';
import { RemoveStudentFromBatchUseCase } from '../../application/use-cases/enrollments/RemoveStudentFromBatchUseCase';
import { BatchEnrollmentCompanionUseCases } from '../../application/use-cases/enrollments/BatchEnrollmentCompanionUseCases';
import { StudentCourseController } from '../controllers/StudentCourseController';
import { StudentSectionController } from '../controllers/StudentSectionController';
import { BatchEnrollmentController } from '../controllers/BatchEnrollmentController';

import { ListExtensionsUseCase } from '../../application/use-cases/extensions/ListExtensionsUseCase';
import { CreateExtensionUseCase } from '../../application/use-cases/extensions/CreateExtensionUseCase';
import { GetExtensionUseCase } from '../../application/use-cases/extensions/GetExtensionUseCase';
import { UpdateExtensionUseCase } from '../../application/use-cases/extensions/UpdateExtensionUseCase';
import { ProgramExtensionController } from '../controllers/ProgramExtensionController';

import { authenticate } from '../../../../shared/middleware/authenticate';
import { validateRequest } from '../../../../shared/middleware/validateRequest';
import { CreateBatchSchema } from '../../application/dto/BatchDTO';
import { CreateStudentSectionSchema, StudentCourseDetailsSchema, StudentCourseListSchema, UpdateStudentSectionSchema } from '../../application/dto/StudentSectionDTO';
import { UpdateExtensionSchema } from '../../application/dto/ProgramExtensionDTO';
import { createStudentExtensionRouter } from './studentExtensionRoutes';

export function createBatchRouter(): Router {
  const router = Router();
  const manageEnrollment = requireRole(['Admin', 'Team Lead']);

  const batchRepo = new PrismaBatchRepository(prisma);
  const batchEnrollmentRepo = new PrismaBatchEnrollmentRepository(prisma, env.APP_URL);
  const batchAccessPolicy = new BatchAccessPolicy(new GetRolePermissionsUseCase());
  const onboardingNotifier = new LoggingEnrollmentOnboardingNotifier();
  const studentSectionRepo = new PrismaStudentSectionRepository(prisma);
  const extensionRepo = new PrismaProgramExtensionRepository(prisma);

  const batchController = new BatchController(
    new ListBatchesUseCase(batchRepo),
    new CreateBatchUseCase(batchRepo),
    new GetBatchUseCase(batchRepo)
  );

  const batchCatalogController = new BatchCatalogController(
    new BatchCatalogUseCases(batchRepo, batchAccessPolicy),
  );

  const batchEnrollmentController = new BatchEnrollmentController(
    new AssignStudentToBatchUseCase(
      batchEnrollmentRepo,
      batchAccessPolicy,
      onboardingNotifier,
      (error, context) => {
        logger.error({
          studentSectionId: context.studentSectionId,
          studentId: context.student.id,
          errorName: error instanceof Error ? error.name : 'UnknownError',
        }, 'Enrollment onboarding notification failed');
      },
    ),
    new RemoveStudentFromBatchUseCase(batchEnrollmentRepo, batchAccessPolicy),
    new BatchEnrollmentCompanionUseCases(batchEnrollmentRepo, batchAccessPolicy),
  );

  const studentSectionController = new StudentSectionController(
    new ListStudentSectionsUseCase(studentSectionRepo),
    new CreateStudentSectionUseCase(studentSectionRepo, batchRepo),
    new GetStudentSectionUseCase(studentSectionRepo),
    new UpdateStudentSectionUseCase(studentSectionRepo),
    new DeleteStudentSectionUseCase(studentSectionRepo),
    new GetStudentMyBatchesUseCase(studentSectionRepo),
    new GetStudentBatchModulesUseCase(studentSectionRepo)
  );

  const extensionController = new ProgramExtensionController(
    new ListExtensionsUseCase(extensionRepo),
    new CreateExtensionUseCase(extensionRepo, studentSectionRepo),
    new GetExtensionUseCase(extensionRepo),
    new UpdateExtensionUseCase(extensionRepo, studentSectionRepo)
  );

  const studentCourseController = new StudentCourseController(
    new GetStudentCoursesUseCase(new PrismaStudentCourseRepository(prisma, env.APP_URL))
  );
  router.post('/student/getStudentSections', authenticate('student'), validateRequest(StudentCourseListSchema), studentCourseController.list);
  router.post('/student/getStudentSectionDetails', authenticate('student'), validateRequest(StudentCourseDetailsSchema), studentCourseController.details);

  router.get('/student/my-batches', authenticate('student'), studentSectionController.myBatches);
  router.get('/student/my-batch/:batchId/modules', authenticate('student'), studentSectionController.batchModules);

  router.get('/program-section-batches', authenticate('institution_user'), batchController.index);
  router.post('/program-section-batches', authenticate('institution_user'), manageEnrollment, validateRequest(CreateBatchSchema), batchController.store);
  router.get('/program-section-batches/:id', authenticate('institution_user'), batchController.show);

  router.get('/batches', authenticate('institution_user'), batchCatalogController.index);
  router.post('/batches', authenticate('institution_user'), batchCatalogController.store);
  router.get('/batches/:id', authenticate('institution_user'), batchCatalogController.show);
  router.put('/batches/:id', authenticate('institution_user'), batchCatalogController.update);
  router.delete('/batches/:id', authenticate('institution_user'), batchCatalogController.destroy);
  router.delete('/batches/:batch_id/students/:student_id', authenticate('institution_user'), batchEnrollmentController.removeFromBatch);

  router.get('/students/by-section', authenticate('institution_user'), batchEnrollmentController.studentsBySection);

  router.get('/student-sections/batch-students', authenticate('institution_user'), batchCatalogController.roster);
  router.post('/student-sections/assign', authenticate('institution_user'), batchEnrollmentController.assign);
  router.post('/student-sections/update-expected-end-date', authenticate('institution_user'), batchEnrollmentController.updateExpectedEndDate);
  router.post('/student-sections/mentors', authenticate('any'), batchEnrollmentController.studentMentors);
  router.post('/student-sections/mark-self-placed', authenticate('institution_user'), batchEnrollmentController.markSelfPlaced);

  router.get('/student-sections', authenticate('institution_user'), studentSectionController.index);
  router.post('/student-sections', authenticate('institution_user'), manageEnrollment, validateRequest(CreateStudentSectionSchema), studentSectionController.store);
  router.get('/student-sections/:id(\\d+)', authenticate('institution_user'), studentSectionController.show);
  router.put('/student-sections/:id(\\d+)', authenticate('institution_user'), manageEnrollment, validateRequest(UpdateStudentSectionSchema), studentSectionController.update);
  router.delete('/student-sections/:id(\\d+)', authenticate('institution_user'), manageEnrollment, studentSectionController.destroy);

  router.use(createStudentExtensionRouter(extensionController));
  router.get('/program-extensions/:id', authenticate('institution_user'), extensionController.show);
  router.put('/program-extensions/:id', authenticate('institution_user'), manageEnrollment, validateRequest(UpdateExtensionSchema), extensionController.update);

  return router;
}

