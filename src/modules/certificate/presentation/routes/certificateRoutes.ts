import { Router } from 'express';
import { prisma } from '../../../../config/database';
import { authenticate } from '../../../../shared/middleware/authenticate';
import { requireRole } from '../../../../shared/middleware/requireRole';
import {
  validateParams,
  validateQuery,
  validateRequest,
} from '../../../../shared/middleware/validateRequest';
import {
  CertificateIdParamSchema,
  CertificateTypesQuerySchema,
  CreateCertificateSchema,
  ListCertificatesQuerySchema,
  SendCertificateEmailSchema,
} from '../../application/dto/CertificateDTO';
import {
  ICertificateMailer,
  ICertificateWhatsappNotifier,
} from '../../application/ports/ICertificateMailer';
import { ICertificatePdfGenerator } from '../../application/ports/ICertificatePdfGenerator';
import { CreateCertificateUseCase } from '../../application/use-cases/CreateCertificateUseCase';
import { GenerateCertificatePdfUseCase } from '../../application/use-cases/GenerateCertificatePdfUseCase';
import { GetCertificateFileUseCase } from '../../application/use-cases/GetCertificateFileUseCase';
import { ListCertificatesUseCase } from '../../application/use-cases/ListCertificatesUseCase';
import { ListCertificateTypesUseCase } from '../../application/use-cases/ListCertificateTypesUseCase';
import { SendCertificateEmailUseCase } from '../../application/use-cases/SendCertificateEmailUseCase';
import {
  NodemailerCertificateMailer,
  WhatsappCertificateNotifier,
} from '../../infrastructure/email/NodemailerCertificateMailer';
import { ChromeCertificatePdfGenerator } from '../../infrastructure/pdf/ChromeCertificatePdfGenerator';
import { PrismaCertificateRepository } from '../../infrastructure/persistence/PrismaCertificateRepository';
import { CertificateController } from '../controllers/CertificateController';

export interface CertificateRouterDeps {
  pdfGenerator?: ICertificatePdfGenerator;
  mailer?: ICertificateMailer;
  whatsappNotifier?: ICertificateWhatsappNotifier;
}

export function createCertificateRouter(deps: CertificateRouterDeps = {}): Router {
  const router = Router();
  const repo = new PrismaCertificateRepository(prisma);
  const pdfGenerator = deps.pdfGenerator ?? new ChromeCertificatePdfGenerator();
  const mailer = deps.mailer ?? new NodemailerCertificateMailer();
  const whatsappNotifier =
    deps.whatsappNotifier ?? new WhatsappCertificateNotifier();

  const controller = new CertificateController(
    new ListCertificateTypesUseCase(repo),
    new ListCertificatesUseCase(repo),
    new CreateCertificateUseCase(repo),
    new GenerateCertificatePdfUseCase(repo, pdfGenerator),
    new SendCertificateEmailUseCase(repo, mailer, whatsappNotifier),
    new GetCertificateFileUseCase(repo)
  );

  const manageCertificates = requireRole([
    'Admin',
    'Team Lead',
    'Placement Officer',
  ]);

  router.get(
    '/certificate-files/:id',
    validateParams(CertificateIdParamSchema),
    controller.publicFile
  );

  router.get(
    '/certificate-types',
    authenticate('institution_user'),
    validateQuery(CertificateTypesQuerySchema),
    controller.types
  );

  router.get(
    '/student-section-certificates',
    authenticate('institution_user'),
    validateQuery(ListCertificatesQuerySchema),
    controller.index
  );

  router.post(
    '/student-section-certificates',
    authenticate('institution_user'),
    manageCertificates,
    validateRequest(CreateCertificateSchema),
    controller.store
  );

  router.post(
    '/student-section-certificates/send-email',
    authenticate('institution_user'),
    manageCertificates,
    validateRequest(SendCertificateEmailSchema),
    controller.sendEmail
  );

  router.post(
    '/student-section-certificates/:id/generate',
    authenticate('institution_user'),
    manageCertificates,
    validateParams(CertificateIdParamSchema),
    controller.generatePdf
  );

  return router;
}

