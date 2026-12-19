import { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { UnauthorizedError } from '../../../../shared/errors/UnauthorizedError';
import { ValidationError } from '../../../../shared/errors/ValidationError';
import {
  StudentCvDetailsQueryInput,
  StudentCvIdParamInput,
} from '../../application/dto/StudentCvDTO';
import { StudentCvActor } from '../../application/services/StudentCvAccessPolicy';
import { GetStudentCvDetailsUseCase } from '../../application/use-cases/GetStudentCvDetailsUseCase';
import {
  DeleteStudentCvUseCase,
  GetStudentCvFileUseCase,
  UploadStudentCvUseCase,
} from '../../application/use-cases/StudentCvFileUseCases';

export const STUDENT_CV_STORAGE_ROOT = path.join(process.cwd(), 'uploads');
const studentCvsDir = path.join(STUDENT_CV_STORAGE_ROOT, 'student_cvs');
if (!fs.existsSync(studentCvsDir)) {
  fs.mkdirSync(studentCvsDir, { recursive: true });
}

const ALLOWED_CV_EXTENSIONS = new Set(['.pdf', '.doc', '.docx']);
const ALLOWED_CV_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/octet-stream',
]);
const MAX_CV_FILE_SIZE_BYTES = 5 * 1024 * 1024;

const cvStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, studentCvsDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const rawId = req.params['id'];
    const safeId = rawId !== undefined && /^\d+$/.test(rawId) ? rawId : 'unknown';
    cb(null, `cv_${safeId}_${Date.now()}${ext}`);
  },
});

const cvUpload = multer({
  storage: cvStorage,
  limits: {
    fileSize: MAX_CV_FILE_SIZE_BYTES,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_CV_EXTENSIONS.has(ext) || !ALLOWED_CV_MIME_TYPES.has(file.mimetype)) {
      cb(new ValidationError('Only PDF, DOC, and DOCX files are allowed'));
      return;
    }
    cb(null, true);
  },
});

export function handleStudentCvUpload(req: Request, res: Response, next: NextFunction): void {
  cvUpload.single('file')(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        next(new ValidationError('CV file size must not exceed 5 MB'));
        return;
      }
      next(new ValidationError(err.message));
      return;
    }
    if (err) {
      next(err);
      return;
    }
    next();
  });
}

function requireActor(req: Request): StudentCvActor {
  if (!req.user) {
    throw new UnauthorizedError('Authentication required');
  }
  return {
    id: req.user.id,
    type: req.user.type,
    role: req.user.role,
  };
}

export class StudentCvController {
  constructor(
    private readonly getDetailsUseCase: GetStudentCvDetailsUseCase,
    private readonly uploadCvUseCase: UploadStudentCvUseCase,
    private readonly getCvFileUseCase: GetStudentCvFileUseCase,
    private readonly deleteCvUseCase: DeleteStudentCvUseCase
  ) {}

  details = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const actor = requireActor(req);
      const query = req.query as unknown as StudentCvDetailsQueryInput;
      const data = await this.getDetailsUseCase.execute(actor, query);
      res.status(200).json({
        success: true,
        data,
      });
    } catch (error) {
      next(error);
    }
  };

  upload = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const actor = requireActor(req);
      const params = req.params as unknown as StudentCvIdParamInput;
      if (!req.file) {
        throw new ValidationError('CV file is required', { file: ['The file field is required.'] });
      }
      const relativePath = `student_cvs/${req.file.filename}`;
      const data = await this.uploadCvUseCase.execute(actor, params.id, relativePath);
      res.status(200).json({
        success: true,
        message: 'CV uploaded successfully',
        data,
      });
    } catch (error) {
      next(error);
    }
  };

  download = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const actor = requireActor(req);
      const params = req.params as unknown as StudentCvIdParamInput;
      const data = await this.getCvFileUseCase.execute(actor, params.id);
      res.status(200).json({
        success: true,
        cv_file_path: data.cv_file_path,
        cv_file_url: data.cv_file_url,
      });
    } catch (error) {
      next(error);
    }
  };

  delete = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const actor = requireActor(req);
      const params = req.params as unknown as StudentCvIdParamInput;
      await this.deleteCvUseCase.execute(actor, params.id);
      res.status(200).json({
        success: true,
        message: 'CV deleted successfully',
      });
    } catch (error) {
      next(error);
    }
  };
}

