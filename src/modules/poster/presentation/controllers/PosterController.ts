import { Request, Response, NextFunction } from 'express';
import { env } from '../../../../config/env';
import { UnauthorizedError } from '../../../../shared/errors/UnauthorizedError';
import { sendSuccess } from '../../../../shared/utils/response';
import { CreatePosterInput, ListPostersQuery, UpdatePosterInput } from '../../application/dto/PosterDTO';
import { ListPostersUseCase } from '../../application/use-cases/ListPostersUseCase';
import { CreatePosterUseCase } from '../../application/use-cases/CreatePosterUseCase';
import { UpdatePosterUseCase } from '../../application/use-cases/UpdatePosterUseCase';
import { DeletePosterUseCase } from '../../application/use-cases/DeletePosterUseCase';
import {
  getRelativePosterImagePath,
  removeUploadedPosterFile,
} from '../../infrastructure/upload/posterUploadMiddleware';

export class PosterController {
  constructor(
    private readonly listPostersUseCase: ListPostersUseCase,
    private readonly createPosterUseCase: CreatePosterUseCase,
    private readonly updatePosterUseCase: UpdatePosterUseCase,
    private readonly deletePosterUseCase: DeletePosterUseCase
  ) {}

  index = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = req.query as unknown as ListPostersQuery;
      const posters = await this.listPostersUseCase.execute(query);
      sendSuccess(
        res,
        posters.map((poster) => poster.toResponseObject(env.APP_URL)),
        'Posters retrieved successfully',
        200
      );
    } catch (error) {
      next(error);
    }
  };

  store = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }

      const input = req.body as CreatePosterInput;
      const imagePath = req.file ? getRelativePosterImagePath(req.file) : null;
      const poster = await this.createPosterUseCase.execute(input, req.user.id, imagePath);

      sendSuccess(
        res,
        poster.toResponseObject(env.APP_URL),
        'Poster created successfully',
        201
      );
    } catch (error) {
      removeUploadedPosterFile(req.file);
      next(error);
    }
  };

  update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }

      const id = Number(req.params['id']);
      const input = req.body as UpdatePosterInput;
      const imagePath = req.file ? getRelativePosterImagePath(req.file) : null;
      const poster = await this.updatePosterUseCase.execute(id, input, req.user.id, imagePath);

      sendSuccess(
        res,
        poster.toResponseObject(env.APP_URL),
        'Poster updated successfully',
        200
      );
    } catch (error) {
      removeUploadedPosterFile(req.file);
      next(error);
    }
  };

  destroy = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }

      const id = Number(req.params['id']);
      await this.deletePosterUseCase.execute(id, req.user.id);

      sendSuccess(res, undefined, 'Poster removed', 200);
    } catch (error) {
      next(error);
    }
  };
}

