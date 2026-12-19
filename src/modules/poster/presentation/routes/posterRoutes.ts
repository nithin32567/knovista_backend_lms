import { Router, Request, Response, NextFunction } from 'express';
import { ZodSchema } from 'zod';
import { prisma } from '../../../../config/database';
import { authenticate } from '../../../../shared/middleware/authenticate';
import { requireRole } from '../../../../shared/middleware/requireRole';
import { validateParams, validateQuery } from '../../../../shared/middleware/validateRequest';
import {
  CreatePosterSchema,
  ListPostersQuerySchema,
  PosterIdParamSchema,
  UpdatePosterSchema,
} from '../../application/dto/PosterDTO';
import { ListPostersUseCase } from '../../application/use-cases/ListPostersUseCase';
import { CreatePosterUseCase } from '../../application/use-cases/CreatePosterUseCase';
import { UpdatePosterUseCase } from '../../application/use-cases/UpdatePosterUseCase';
import { DeletePosterUseCase } from '../../application/use-cases/DeletePosterUseCase';
import { PrismaPosterRepository } from '../../infrastructure/persistence/PrismaPosterRepository';
import {
  handlePosterUpload,
  LocalPosterFileStorage,
  removeUploadedPosterFile,
} from '../../infrastructure/upload/posterUploadMiddleware';
import { PosterController } from '../controllers/PosterController';

function validatePosterBody(schema: ZodSchema) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      req.body = await schema.parseAsync(req.body);
      next();
    } catch (error) {
      removeUploadedPosterFile(req.file);
      next(error);
    }
  };
}

export function createPosterRouter(): Router {
  const router = Router();
  const posterRepository = new PrismaPosterRepository(prisma);
  const fileStorage = new LocalPosterFileStorage();

  const controller = new PosterController(
    new ListPostersUseCase(posterRepository),
    new CreatePosterUseCase(posterRepository),
    new UpdatePosterUseCase(posterRepository, fileStorage),
    new DeletePosterUseCase(posterRepository)
  );

  const viewPosters = requireRole(['Admin', 'Team Lead']);
  const managePosters = requireRole(['Admin']);

  router.get(
    '/posters',
    authenticate('institution_user'),
    viewPosters,
    validateQuery(ListPostersQuerySchema),
    controller.index
  );

  router.post(
    '/posters',
    authenticate('institution_user'),
    managePosters,
    handlePosterUpload,
    validatePosterBody(CreatePosterSchema),
    controller.store
  );

  router.post(
    '/posters/:id',
    authenticate('institution_user'),
    managePosters,
    validateParams(PosterIdParamSchema),
    handlePosterUpload,
    validatePosterBody(UpdatePosterSchema),
    controller.update
  );

  router.put(
    '/posters/:id',
    authenticate('institution_user'),
    managePosters,
    validateParams(PosterIdParamSchema),
    handlePosterUpload,
    validatePosterBody(UpdatePosterSchema),
    controller.update
  );

  router.delete(
    '/posters/:id',
    authenticate('institution_user'),
    managePosters,
    validateParams(PosterIdParamSchema),
    controller.destroy
  );

  return router;
}

