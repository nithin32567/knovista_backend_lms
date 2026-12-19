import { Router } from 'express';
import { prisma } from '../../../../config/database';
import { env } from '../../../../config/env';
import { authenticate } from '../../../../shared/middleware/authenticate';
import {
  validateParams,
  validateQuery,
  validateRequest,
} from '../../../../shared/middleware/validateRequest';
import { GetRolePermissionsUseCase } from '../../../users/application/use-cases/GetRolePermissionsUseCase';
import {
  ApproveAuthStatusSchema,
  AssignStudentToCompanySchema,
  ChangePlacementDetailStatusSchema,
  CreatePlacementCompanySchema,
  FetchPlacementDetailsSchema,
  ListPlacementCompaniesQuerySchema,
  SoftDeletePlacementCompanySchema,
  UpdatePlacementCompanySchema,
} from '../../application/dto/PlacementCompanyDTO';
import {
  FeedbackIdParamSchema,
  ListPlacementFeedbacksQuerySchema,
  ListPlacementTypesQuerySchema,
  PlacementOfficerStudentsQuerySchema,
  SavePlacementFeedbackSchema,
  SendPlacementEmailSchema,
  StudentSectionIdParamSchema,
} from '../../application/dto/PlacementFeedbackDTO';
import { IPlacementMailer } from '../../application/ports/IPlacementMailer';
import { IPlacementNotifier } from '../../application/ports/IPlacementNotifier';
import { IPlacementTermsPdfGenerator } from '../../application/ports/IPlacementTermsPdfGenerator';
import { PlacementAccessPolicy } from '../../application/services/PlacementAccessPolicy';
import { ApprovePlacementCompanyAuthUseCase } from '../../application/use-cases/company/ApprovePlacementCompanyAuthUseCase';
import { CreatePlacementCompanyUseCase } from '../../application/use-cases/company/CreatePlacementCompanyUseCase';
import { ListPlacementCompaniesUseCase } from '../../application/use-cases/company/ListPlacementCompaniesUseCase';
import { SoftDeletePlacementCompanyUseCase } from '../../application/use-cases/company/SoftDeletePlacementCompanyUseCase';
import { UpdatePlacementCompanyUseCase } from '../../application/use-cases/company/UpdatePlacementCompanyUseCase';
import { DeletePlacementFeedbackUseCase } from '../../application/use-cases/feedback/DeletePlacementFeedbackUseCase';
import { ListPlacementFeedbacksUseCase } from '../../application/use-cases/feedback/ListPlacementFeedbacksUseCase';
import { ListPlacementOfficerStudentsUseCase } from '../../application/use-cases/feedback/ListPlacementOfficerStudentsUseCase';
import { ListPlacementTypesUseCase } from '../../application/use-cases/feedback/ListPlacementTypesUseCase';
import { SavePlacementFeedbackUseCase } from '../../application/use-cases/feedback/SavePlacementFeedbackUseCase';
import { SendPlacementTermsEmailUseCase } from '../../application/use-cases/feedback/SendPlacementTermsEmailUseCase';
import { AssignStudentToCompanyUseCase } from '../../application/use-cases/interview/AssignStudentToCompanyUseCase';
import { ChangePlacementDetailStatusUseCase } from '../../application/use-cases/interview/ChangePlacementDetailStatusUseCase';
import { FetchPlacementDetailsUseCase } from '../../application/use-cases/interview/FetchPlacementDetailsUseCase';
import { NodemailerPlacementMailer } from '../../infrastructure/email/NodemailerPlacementMailer';
import { PrismaPlacementNotifier } from '../../infrastructure/notifications/PrismaPlacementNotifier';
import { ChromePlacementTermsPdfGenerator } from '../../infrastructure/pdf/ChromePlacementTermsPdfGenerator';
import { PrismaPlacementCompanyRepository } from '../../infrastructure/persistence/PrismaPlacementCompanyRepository';
import { PrismaPlacementFeedbackRepository } from '../../infrastructure/persistence/PrismaPlacementFeedbackRepository';
import { PlacementCompanyController } from '../controllers/PlacementCompanyController';
import { PlacementController } from '../controllers/PlacementController';

export interface PlacementRouterDeps {
  notifier?: IPlacementNotifier;
  pdfGenerator?: IPlacementTermsPdfGenerator;
  mailer?: IPlacementMailer;
}

export function createPlacementRouter(deps: PlacementRouterDeps = {}): Router {
  const router = Router();

  const companyRepo = new PrismaPlacementCompanyRepository(prisma);
  const feedbackRepo = new PrismaPlacementFeedbackRepository(prisma, env.APP_URL);
  const accessPolicy = new PlacementAccessPolicy(new GetRolePermissionsUseCase());
  const notifier = deps.notifier ?? new PrismaPlacementNotifier(prisma);
  const pdfGenerator = deps.pdfGenerator ?? new ChromePlacementTermsPdfGenerator();
  const mailer = deps.mailer ?? new NodemailerPlacementMailer();

  const companyController = new PlacementCompanyController(
    new ListPlacementCompaniesUseCase(companyRepo, accessPolicy),
    new CreatePlacementCompanyUseCase(companyRepo, accessPolicy, notifier),
    new UpdatePlacementCompanyUseCase(companyRepo, accessPolicy, notifier),
    new ApprovePlacementCompanyAuthUseCase(companyRepo, accessPolicy),
    new SoftDeletePlacementCompanyUseCase(companyRepo, accessPolicy),
    new AssignStudentToCompanyUseCase(companyRepo, accessPolicy, notifier),
    new ChangePlacementDetailStatusUseCase(companyRepo, accessPolicy, notifier),
    new FetchPlacementDetailsUseCase(companyRepo, accessPolicy)
  );

  const placementController = new PlacementController(
    new ListPlacementTypesUseCase(feedbackRepo, accessPolicy),
    new SavePlacementFeedbackUseCase(feedbackRepo, accessPolicy),
    new ListPlacementFeedbacksUseCase(feedbackRepo, accessPolicy),
    new DeletePlacementFeedbackUseCase(feedbackRepo, accessPolicy),
    new SendPlacementTermsEmailUseCase(feedbackRepo, accessPolicy, pdfGenerator, mailer),
    new ListPlacementOfficerStudentsUseCase(feedbackRepo, accessPolicy)
  );

  router.get(
    '/placement-companies',
    authenticate('institution_user'),
    validateQuery(ListPlacementCompaniesQuerySchema),
    companyController.index
  );

  router.post(
    '/placement-companies',
    authenticate('institution_user'),
    validateRequest(CreatePlacementCompanySchema),
    companyController.store
  );

  router.post(
    '/placement-companies/approve-auth-status',
    authenticate('institution_user'),
    validateRequest(ApproveAuthStatusSchema),
    companyController.approveAuthStatus
  );

  router.post(
    '/placement-companies/assign-student',
    authenticate('institution_user'),
    validateRequest(AssignStudentToCompanySchema),
    companyController.assignStudent
  );

  router.post(
    '/placement-companies/update',
    authenticate('institution_user'),
    validateRequest(UpdatePlacementCompanySchema),
    companyController.update
  );

  router.post(
    '/placement-companies/soft-delete',
    authenticate('institution_user'),
    validateRequest(SoftDeletePlacementCompanySchema),
    companyController.softDelete
  );

  router.post(
    '/placement-details/change-status',
    authenticate('institution_user'),
    validateRequest(ChangePlacementDetailStatusSchema),
    companyController.changePlacementDetailStatus
  );

  router.post(
    '/placement-details/fetch',
    authenticate('institution_user'),
    validateRequest(FetchPlacementDetailsSchema),
    companyController.fetchPlacementDetails
  );

  router.get(
    '/placement-types',
    authenticate('institution_user'),
    validateQuery(ListPlacementTypesQuerySchema),
    placementController.index
  );

  router.post(
    '/placements/feedback',
    authenticate('institution_user'),
    validateRequest(SavePlacementFeedbackSchema),
    placementController.saveFeedback
  );

  router.get(
    '/placements/feedbacks',
    authenticate('institution_user'),
    validateQuery(ListPlacementFeedbacksQuerySchema),
    placementController.listFeedbacks
  );

  router.get(
    '/placements/feedbacks/:student_section_id',
    authenticate('institution_user'),
    validateParams(StudentSectionIdParamSchema),
    placementController.listFeedbacks
  );

  router.delete(
    '/placements/feedbacks/:id',
    authenticate('institution_user'),
    validateParams(FeedbackIdParamSchema),
    placementController.deleteFeedback
  );

  router.post(
    '/placements/send-email',
    authenticate('institution_user'),
    validateRequest(SendPlacementEmailSchema),
    placementController.sendEmail
  );

  router.get(
    '/placement-officer/students',
    authenticate('institution_user'),
    validateQuery(PlacementOfficerStudentsQuerySchema),
    placementController.getPlacementOfficerStudents
  );

  return router;
}

