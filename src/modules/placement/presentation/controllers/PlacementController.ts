import { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../../../../shared/errors/UnauthorizedError';
import { sendSuccess } from '../../../../shared/utils/response';
import {
  FeedbackIdParamSchema,
  ListPlacementTypesQuerySchema,
  PlacementOfficerStudentsQuerySchema,
  SavePlacementFeedbackSchema,
  SendPlacementEmailSchema,
  StudentSectionIdParamSchema,
} from '../../application/dto/PlacementFeedbackDTO';
import { PlacementActor } from '../../application/services/PlacementAccessPolicy';
import { DeletePlacementFeedbackUseCase } from '../../application/use-cases/feedback/DeletePlacementFeedbackUseCase';
import { ListPlacementFeedbacksUseCase } from '../../application/use-cases/feedback/ListPlacementFeedbacksUseCase';
import { ListPlacementOfficerStudentsUseCase } from '../../application/use-cases/feedback/ListPlacementOfficerStudentsUseCase';
import { ListPlacementTypesUseCase } from '../../application/use-cases/feedback/ListPlacementTypesUseCase';
import { SavePlacementFeedbackUseCase } from '../../application/use-cases/feedback/SavePlacementFeedbackUseCase';
import { SendPlacementTermsEmailUseCase } from '../../application/use-cases/feedback/SendPlacementTermsEmailUseCase';

export class PlacementController {
  constructor(
    private readonly listTypesUseCase: ListPlacementTypesUseCase,
    private readonly saveFeedbackUseCase: SavePlacementFeedbackUseCase,
    private readonly listFeedbacksUseCase: ListPlacementFeedbacksUseCase,
    private readonly deleteFeedbackUseCase: DeletePlacementFeedbackUseCase,
    private readonly sendTermsEmailUseCase: SendPlacementTermsEmailUseCase,
    private readonly listOfficerStudentsUseCase: ListPlacementOfficerStudentsUseCase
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
      const query = ListPlacementTypesQuerySchema.parse(req.query);
      const data = await this.listTypesUseCase.execute(actor, query.status);
      sendSuccess(res, data, 'Placement types retrieved successfully');
    } catch (error) {
      next(error);
    }
  };

  saveFeedback = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const actor = this.resolveActor(req);
      const input = SavePlacementFeedbackSchema.parse(req.body);
      const data = await this.saveFeedbackUseCase.execute(actor, input);
      sendSuccess(res, data, 'Feedback saved successfully', 201);
    } catch (error) {
      next(error);
    }
  };

  listFeedbacks = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const actor = this.resolveActor(req);
      const rawSectionId = req.params['student_section_id'] ?? req.query['student_section_id'];
      const { student_section_id } = StudentSectionIdParamSchema.parse({
        student_section_id: rawSectionId,
      });
      const data = await this.listFeedbacksUseCase.execute(actor, student_section_id);
      sendSuccess(res, data, 'Placement feedbacks retrieved successfully');
    } catch (error) {
      next(error);
    }
  };

  deleteFeedback = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const actor = this.resolveActor(req);
      const { id } = FeedbackIdParamSchema.parse(req.params);
      await this.deleteFeedbackUseCase.execute(actor, id);
      sendSuccess(res, undefined, 'Feedback deleted successfully');
    } catch (error) {
      next(error);
    }
  };

  sendEmail = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const actor = this.resolveActor(req);
      const input = SendPlacementEmailSchema.parse(req.body);
      const result = await this.sendTermsEmailUseCase.execute(actor, input);
      sendSuccess(res, result.data, `Email sent successfully to ${result.toEmail}`);
    } catch (error) {
      next(error);
    }
  };

  getPlacementOfficerStudents = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const actor = this.resolveActor(req);
      const query = PlacementOfficerStudentsQuerySchema.parse(req.query);
      const data = await this.listOfficerStudentsUseCase.execute(actor, query);
      sendSuccess(res, data, 'Placement officer students retrieved successfully');
    } catch (error) {
      next(error);
    }
  };
}

