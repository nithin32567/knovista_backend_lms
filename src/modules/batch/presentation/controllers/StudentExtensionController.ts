import { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../../../../shared/errors/UnauthorizedError';
import { sendSuccess } from '../../../../shared/utils/response';
import {
  StudentExtensionCreateSchema,
  StudentExtensionFiltersSchema,
  StudentExtensionIdSchema,
  StudentExtensionReviewSchema,
} from '../../application/dto/StudentExtensionRequestDTO';
import { StudentExtensionUseCases } from '../../application/use-cases/extensions/StudentExtensionUseCases';

export class StudentExtensionController {
  constructor(private readonly extensions: StudentExtensionUseCases) {}

  submit = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = req.user;
      if (user?.type !== 'student') throw new UnauthorizedError('Student session required');
      const { batch_id } = StudentExtensionCreateSchema.parse(req.body);
      const result = await this.extensions.submit(user.id, batch_id);
      const message = result.created ? 'Extension request created' : 'An extension request is already pending for this batch';
      sendSuccess(res, result.request, message, result.created ? 201 : 200);
    } catch (error) {
      next(error);
    }
  };

  studentIndex = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = req.user;
      if (user?.type !== 'student') throw new UnauthorizedError('Student session required');
      const filters = StudentExtensionFiltersSchema.parse(req.query);
      const extensions = await this.extensions.listForStudent(user.id, filters);
      sendSuccess(res, extensions, 'Extension requests retrieved successfully');
    } catch (error) {
      next(error);
    }
  };

  staffIndex = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = req.user;
      if (user?.type !== 'institution_user') throw new UnauthorizedError('Staff session required');
      const filters = StudentExtensionFiltersSchema.parse(req.query);
      const extensions = await this.extensions.listForStaff(user.id, user.role, filters);
      sendSuccess(res, extensions, 'Extension requests retrieved successfully');
    } catch (error) {
      next(error);
    }
  };

  review = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = req.user;
      if (user?.type !== 'institution_user') throw new UnauthorizedError('Staff session required');
      const { id } = StudentExtensionIdSchema.parse(req.params);
      const { status } = StudentExtensionReviewSchema.parse(req.body);
      const extension = await this.extensions.review(id, user.id, user.role, status);
      sendSuccess(res, extension, 'Status updated');
    } catch (error) {
      next(error);
    }
  };
}
