import { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { ListAddonCoursesUseCase } from '../../application/use-cases/ListAddonCoursesUseCase';
import { GetAddonCourseUseCase } from '../../application/use-cases/GetAddonCourseUseCase';
import { CreateAddonCourseUseCase } from '../../application/use-cases/CreateAddonCourseUseCase';
import { UpdateAddonCourseUseCase } from '../../application/use-cases/UpdateAddonCourseUseCase';
import { DeleteAddonCourseUseCase } from '../../application/use-cases/DeleteAddonCourseUseCase';
import { AddAddonCourseVideosUseCase } from '../../application/use-cases/AddAddonCourseVideosUseCase';
import { ListAddonCourseVideosUseCase } from '../../application/use-cases/ListAddonCourseVideosUseCase';
import { UpdateAddonCourseVideoUseCase } from '../../application/use-cases/UpdateAddonCourseVideoUseCase';
import { DeleteAddonCourseVideoUseCase } from '../../application/use-cases/DeleteAddonCourseVideoUseCase';
import { ListAddonCourseStudentsUseCase } from '../../application/use-cases/ListAddonCourseStudentsUseCase';
import { ListStudentAddonCoursesUseCase } from '../../application/use-cases/ListStudentAddonCoursesUseCase';
import { StartStudentAddonCourseUseCase } from '../../application/use-cases/StartStudentAddonCourseUseCase';
import { GetStudentAddonCourseVideosUseCase } from '../../application/use-cases/GetStudentAddonCourseVideosUseCase';
import { CompleteAddonCourseVideoUseCase } from '../../application/use-cases/CompleteAddonCourseVideoUseCase';
import {
  AddAddonCourseVideosInput,
  CompleteAddonCourseVideoInput,
  CreateAddonCourseInput,
  ListAddonCourseStudentsQuery,
  ListAddonCourseVideosQuery,
  ListAddonCoursesQuery,
  ListStudentAddonCoursesQuery,
  UpdateAddonCourseInput,
  UpdateAddonCourseVideoInput,
} from '../../application/dto/AddonCourseDTO';
import { sendSuccess } from '../../../../shared/utils/response';
import { UnauthorizedError } from '../../../../shared/errors/UnauthorizedError';

function toRelativeAddonPath(file: Express.Multer.File): string {
  const uploadsRoot = path.join(process.cwd(), 'uploads');
  return path.relative(uploadsRoot, file.path).split(path.sep).join('/');
}

function removeStoredFiles(relativePaths: Array<string | null | undefined>): void {
  const uploadsRoot = path.join(process.cwd(), 'uploads');
  for (const rel of relativePaths) {
    if (!rel) {
      continue;
    }
    const normalized = rel.replace(/^\/?storage\//, '').replace(/^\/+/, '');
    const fullPath = path.resolve(uploadsRoot, normalized);
    if (!fullPath.startsWith(uploadsRoot)) {
      continue;
    }
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  }
}

function extractMulterFiles(req: Request): Express.Multer.File[] {
  if (Array.isArray(req.files)) {
    return req.files;
  }
  if (req.files && typeof req.files === 'object') {
    return Object.values(req.files).flat();
  }
  if (req.file) {
    return [req.file];
  }
  return [];
}

export class AddonCourseController {
  constructor(
    private readonly listAddonCoursesUseCase: ListAddonCoursesUseCase,
    private readonly getAddonCourseUseCase: GetAddonCourseUseCase,
    private readonly createAddonCourseUseCase: CreateAddonCourseUseCase,
    private readonly updateAddonCourseUseCase: UpdateAddonCourseUseCase,
    private readonly deleteAddonCourseUseCase: DeleteAddonCourseUseCase,
    private readonly addAddonCourseVideosUseCase: AddAddonCourseVideosUseCase,
    private readonly listAddonCourseVideosUseCase: ListAddonCourseVideosUseCase,
    private readonly updateAddonCourseVideoUseCase: UpdateAddonCourseVideoUseCase,
    private readonly deleteAddonCourseVideoUseCase: DeleteAddonCourseVideoUseCase,
    private readonly listAddonCourseStudentsUseCase: ListAddonCourseStudentsUseCase,
    private readonly listStudentAddonCoursesUseCase: ListStudentAddonCoursesUseCase,
    private readonly startStudentAddonCourseUseCase: StartStudentAddonCourseUseCase,
    private readonly getStudentAddonCourseVideosUseCase: GetStudentAddonCourseVideosUseCase,
    private readonly completeAddonCourseVideoUseCase: CompleteAddonCourseVideoUseCase
  ) {}

  index = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = req.query as unknown as ListAddonCoursesQuery;
      const result = await this.listAddonCoursesUseCase.execute(query);
      res.status(200).json({
        success: true,
        data: result.items,
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  };

  studentIndex = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = req.query as unknown as ListStudentAddonCoursesQuery;
      const result = await this.listStudentAddonCoursesUseCase.execute(query);
      res.status(200).json({
        success: true,
        data: result.items,
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  };

  studentStart = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }
      const courseId = Number(req.params['id']);
      const result = await this.startStudentAddonCourseUseCase.execute(req.user.id, courseId);
      sendSuccess(
        res,
        result.data,
        result.created ? 'Addon course started' : 'Addon course progress updated',
        result.created ? 201 : 200
      );
    } catch (error) {
      next(error);
    }
  };

  completeVideo = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }
      const input = req.body as CompleteAddonCourseVideoInput;
      const result = await this.completeAddonCourseVideoUseCase.execute(input, {
        id: req.user.id,
        type: req.user.type,
      });
      sendSuccess(res, result, 'Video marked as completed', 200);
    } catch (error) {
      next(error);
    }
  };

  studentVideos = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }
      const courseId = Number(req.params['id']);
      const result = await this.getStudentAddonCourseVideosUseCase.execute(req.user.id, courseId);
      sendSuccess(res, result, 'Addon course videos retrieved successfully', 200);
    } catch (error) {
      next(error);
    }
  };

  students = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const courseId = Number(req.params['id']);
      const query = req.query as unknown as ListAddonCourseStudentsQuery;
      const result = await this.listAddonCourseStudentsUseCase.execute(courseId, query);
      res.status(200).json({
        success: true,
        course: result.course,
        data: result.items,
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  };

  show = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const courseId = Number(req.params['id']);
      const course = await this.getAddonCourseUseCase.execute(courseId);
      sendSuccess(res, course, 'Addon course retrieved successfully', 200);
    } catch (error) {
      next(error);
    }
  };

  store = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }
      const input = req.body as CreateAddonCourseInput;
      const files = extractMulterFiles(req);
      const iconFile = files.find((f) => f.fieldname === 'icon');
      const coverFile = files.find((f) => f.fieldname === 'cover_image');

      const course = await this.createAddonCourseUseCase.execute(input, req.user.id, {
        iconPath: iconFile ? toRelativeAddonPath(iconFile) : null,
        coverImagePath: coverFile ? toRelativeAddonPath(coverFile) : null,
      });

      sendSuccess(res, course, 'Addon course created successfully', 201);
    } catch (error) {
      next(error);
    }
  };

  update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }
      const courseId = Number(req.params['id']);
      const input = req.body as UpdateAddonCourseInput;
      const files = extractMulterFiles(req);

      const iconFile = files.find((f) => f.fieldname === 'icon');
      const coverFile = files.find((f) => f.fieldname === 'cover_image');
      const videoThumbnailPaths: Record<number, string> = {};

      for (const file of files) {
        const match = /^videos\[(\d+)\]\[thumbnail\]$/.exec(file.fieldname);
        if (match && match[1] !== undefined) {
          videoThumbnailPaths[Number(match[1])] = toRelativeAddonPath(file);
        }
      }

      const result = await this.updateAddonCourseUseCase.execute(courseId, input, req.user.id, {
        iconPath: iconFile ? toRelativeAddonPath(iconFile) : undefined,
        coverImagePath: coverFile ? toRelativeAddonPath(coverFile) : undefined,
        videoThumbnailPaths,
      });

      removeStoredFiles(result.removedFiles);
      sendSuccess(res, result.course, 'Addon course updated successfully', 200);
    } catch (error) {
      next(error);
    }
  };

  addVideos = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }
      const courseId = Number(req.params['id']);
      const input = req.body as AddAddonCourseVideosInput;
      const files = extractMulterFiles(req);
      const thumbnailPaths: Record<number, string> = {};

      for (const file of files) {
        const match = /^videos\[(\d+)\]\[thumbnail\]$/.exec(file.fieldname);
        if (match && match[1] !== undefined) {
          thumbnailPaths[Number(match[1])] = toRelativeAddonPath(file);
        }
      }

      const result = await this.addAddonCourseVideosUseCase.execute(
        courseId,
        input,
        req.user.id,
        thumbnailPaths
      );

      sendSuccess(res, result, 'Videos added successfully', 201);
    } catch (error) {
      next(error);
    }
  };

  listVideos = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const courseId = Number(req.params['id']);
      const query = req.query as unknown as ListAddonCourseVideosQuery;
      const result = await this.listAddonCourseVideosUseCase.execute(courseId, query);
      res.status(200).json({
        success: true,
        course: result.course,
        data: result.items,
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  };

  updateVideo = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }
      const courseId = Number(req.params['id']);
      const videoId = Number(req.params['videoId']);
      const input = req.body as UpdateAddonCourseVideoInput;
      const files = extractMulterFiles(req);
      const thumbnailFile = files.find(
        (f) => f.fieldname === 'thumbnail' || /^videos\[\d+\]\[thumbnail\]$/.test(f.fieldname)
      );

      const result = await this.updateAddonCourseVideoUseCase.execute(
        courseId,
        videoId,
        input,
        req.user.id,
        thumbnailFile ? toRelativeAddonPath(thumbnailFile) : undefined
      );

      if (result.oldThumbnail) {
        removeStoredFiles([result.oldThumbnail]);
      }

      sendSuccess(res, result.video, 'Video updated successfully', 200);
    } catch (error) {
      next(error);
    }
  };

  destroy = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }
      const courseId = Number(req.params['id']);
      await this.deleteAddonCourseUseCase.execute(courseId, req.user.id);
      sendSuccess(res, undefined, 'Addon course deleted successfully', 200);
    } catch (error) {
      next(error);
    }
  };

  destroyVideo = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }
      const courseId = Number(req.params['id']);
      const videoId = Number(req.params['videoId']);
      const course = await this.deleteAddonCourseVideoUseCase.execute(
        courseId,
        videoId,
        req.user.id
      );
      sendSuccess(res, course, 'Video deleted successfully', 200);
    } catch (error) {
      next(error);
    }
  };
}

