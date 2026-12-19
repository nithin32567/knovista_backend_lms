import { NextFunction, Request, Response } from 'express';
import { env } from '../../../../config/env';
import { UnauthorizedError } from '../../../../shared/errors/UnauthorizedError';
import { sendSuccess } from '../../../../shared/utils/response';
import {
  CertificateIdParamInput,
  CertificateTypesQueryInput,
  CreateCertificateInput,
  ListCertificatesQueryInput,
  SendCertificateEmailInput,
} from '../../application/dto/CertificateDTO';
import { CreateCertificateUseCase } from '../../application/use-cases/CreateCertificateUseCase';
import { GenerateCertificatePdfUseCase } from '../../application/use-cases/GenerateCertificatePdfUseCase';
import { GetCertificateFileUseCase } from '../../application/use-cases/GetCertificateFileUseCase';
import { ListCertificatesUseCase } from '../../application/use-cases/ListCertificatesUseCase';
import { ListCertificateTypesUseCase } from '../../application/use-cases/ListCertificateTypesUseCase';
import { SendCertificateEmailUseCase } from '../../application/use-cases/SendCertificateEmailUseCase';

function resolveRequestBaseUrl(req: Request): string {
  const host = req.get('host');
  if (host) {
    return `${req.protocol}://${host}`;
  }
  return env.APP_URL;
}

export class CertificateController {
  constructor(
    private readonly listCertificateTypesUseCase: ListCertificateTypesUseCase,
    private readonly listCertificatesUseCase: ListCertificatesUseCase,
    private readonly createCertificateUseCase: CreateCertificateUseCase,
    private readonly generateCertificatePdfUseCase: GenerateCertificatePdfUseCase,
    private readonly sendCertificateEmailUseCase: SendCertificateEmailUseCase,
    private readonly getCertificateFileUseCase: GetCertificateFileUseCase
  ) {}

  types = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = req.query as unknown as CertificateTypesQueryInput;
      const types = await this.listCertificateTypesUseCase.execute(query.status);
      sendSuccess(res, types, 'Certificate types fetched successfully');
    } catch (err) {
      next(err);
    }
  };

  index = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user || req.user.type !== 'institution_user') {
        throw new UnauthorizedError('Unauthorized');
      }
      const query = req.query as unknown as ListCertificatesQueryInput;
      const result = await this.listCertificatesUseCase.execute(
        query,
        {
          userId: req.user.id,
          roleName: req.user.role ?? '',
        },
        resolveRequestBaseUrl(req)
      );
      res.status(200).json({
        success: true,
        data: result.data,
        pagination: result.pagination,
      });
    } catch (err) {
      next(err);
    }
  };

  store = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user || req.user.type !== 'institution_user') {
        throw new UnauthorizedError('Unauthorized');
      }
      const body = req.body as CreateCertificateInput;
      const created = await this.createCertificateUseCase.execute(body, req.user.id);
      sendSuccess(res, created, 'Certificate created successfully', 201);
    } catch (err) {
      next(err);
    }
  };

  generatePdf = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.user || req.user.type !== 'institution_user') {
        throw new UnauthorizedError('Unauthorized');
      }
      const params = req.params as unknown as CertificateIdParamInput;
      const generated = await this.generateCertificatePdfUseCase.execute(
        params.id,
        req.user.id,
        resolveRequestBaseUrl(req)
      );
      sendSuccess(res, generated, 'Certificate generated successfully');
    } catch (err) {
      next(err);
    }
  };

  sendEmail = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user || req.user.type !== 'institution_user') {
        throw new UnauthorizedError('Unauthorized');
      }
      const body = req.body as SendCertificateEmailInput;
      const result = await this.sendCertificateEmailUseCase.execute(body);
      sendSuccess(res, undefined, `Certificate emailed successfully to ${result.email}`);
    } catch (err) {
      next(err);
    }
  };

  publicFile = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const params = req.params as unknown as CertificateIdParamInput;
      const file = await this.getCertificateFileUseCase.execute(params.id);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="${file.fileName}"`);
      res.sendFile(file.fullPath);
    } catch (err) {
      next(err);
    }
  };
}

