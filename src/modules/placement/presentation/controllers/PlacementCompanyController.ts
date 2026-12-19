import { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../../../../shared/errors/UnauthorizedError';
import { sendSuccess } from '../../../../shared/utils/response';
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
import { PlacementActor } from '../../application/services/PlacementAccessPolicy';
import { ApprovePlacementCompanyAuthUseCase } from '../../application/use-cases/company/ApprovePlacementCompanyAuthUseCase';
import { CreatePlacementCompanyUseCase } from '../../application/use-cases/company/CreatePlacementCompanyUseCase';
import { ListPlacementCompaniesUseCase } from '../../application/use-cases/company/ListPlacementCompaniesUseCase';
import { SoftDeletePlacementCompanyUseCase } from '../../application/use-cases/company/SoftDeletePlacementCompanyUseCase';
import { UpdatePlacementCompanyUseCase } from '../../application/use-cases/company/UpdatePlacementCompanyUseCase';
import { AssignStudentToCompanyUseCase } from '../../application/use-cases/interview/AssignStudentToCompanyUseCase';
import { ChangePlacementDetailStatusUseCase } from '../../application/use-cases/interview/ChangePlacementDetailStatusUseCase';
import { FetchPlacementDetailsUseCase } from '../../application/use-cases/interview/FetchPlacementDetailsUseCase';

export class PlacementCompanyController {
  constructor(
    private readonly listCompaniesUseCase: ListPlacementCompaniesUseCase,
    private readonly createCompanyUseCase: CreatePlacementCompanyUseCase,
    private readonly updateCompanyUseCase: UpdatePlacementCompanyUseCase,
    private readonly approveAuthUseCase: ApprovePlacementCompanyAuthUseCase,
    private readonly softDeleteCompanyUseCase: SoftDeletePlacementCompanyUseCase,
    private readonly assignStudentUseCase: AssignStudentToCompanyUseCase,
    private readonly changeDetailStatusUseCase: ChangePlacementDetailStatusUseCase,
    private readonly fetchDetailsUseCase: FetchPlacementDetailsUseCase
  ) {}

  private resolveActor(req: Request): PlacementActor {
    if (!req.user) {
      throw new UnauthorizedError('Authentication required');
    }
    return {
      id: req.user.id,
      type: req.user.type,
      role: req.user.role,
    };
  }

  index = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const actor = this.resolveActor(req);
      const query = ListPlacementCompaniesQuerySchema.parse(req.query);
      const data = await this.listCompaniesUseCase.execute(actor, query);
      sendSuccess(res, data, 'Placement companies retrieved successfully');
    } catch (error) {
      next(error);
    }
  };

  store = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const actor = this.resolveActor(req);
      const input = CreatePlacementCompanySchema.parse(req.body);
      const data = await this.createCompanyUseCase.execute(actor, input);
      sendSuccess(res, data, 'Placement company created successfully', 201);
    } catch (error) {
      next(error);
    }
  };

  update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const actor = this.resolveActor(req);
      const input = UpdatePlacementCompanySchema.parse(req.body);
      const data = await this.updateCompanyUseCase.execute(actor, input);
      sendSuccess(res, data, 'Placement company updated successfully');
    } catch (error) {
      next(error);
    }
  };

  approveAuthStatus = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const actor = this.resolveActor(req);
      const input = ApproveAuthStatusSchema.parse(req.body);
      const data = await this.approveAuthUseCase.execute(actor, input);
      sendSuccess(res, data, 'Placement company authorization status updated');
    } catch (error) {
      next(error);
    }
  };

  softDelete = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const actor = this.resolveActor(req);
      const input = SoftDeletePlacementCompanySchema.parse(req.body);
      const data = await this.softDeleteCompanyUseCase.execute(actor, input);
      sendSuccess(res, data, 'Placement company deleted successfully');
    } catch (error) {
      next(error);
    }
  };

  assignStudent = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const actor = this.resolveActor(req);
      const input = AssignStudentToCompanySchema.parse(req.body);
      const data = await this.assignStudentUseCase.execute(actor, input);
      sendSuccess(res, data, 'Student assigned to placement company successfully', 201);
    } catch (error) {
      next(error);
    }
  };

  changePlacementDetailStatus = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const actor = this.resolveActor(req);
      const input = ChangePlacementDetailStatusSchema.parse(req.body);
      const data = await this.changeDetailStatusUseCase.execute(actor, input);
      sendSuccess(res, data, 'Placement detail status updated successfully');
    } catch (error) {
      next(error);
    }
  };

  fetchPlacementDetails = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const actor = this.resolveActor(req);
      const input = FetchPlacementDetailsSchema.parse(req.body);
      const data = await this.fetchDetailsUseCase.execute(actor, input);
      sendSuccess(res, data, 'Placement details retrieved successfully');
    } catch (error) {
      next(error);
    }
  };
}

