import { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { ValidationError } from '../../../../shared/errors/ValidationError';
import { IPosterFileStorage } from '../../application/ports/IPosterFileStorage';

const postersUploadsDir = path.join(process.cwd(), 'uploads', 'posters');
if (!fs.existsSync(postersUploadsDir)) {
  fs.mkdirSync(postersUploadsDir, { recursive: true });
}

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const ALLOWED_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);

const posterStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, postersUploadsDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ALLOWED_IMAGE_EXTENSIONS.has(ext) ? ext : '.png';
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `poster-${uniqueSuffix}${safeExt}`);
  },
});

const posterUpload = multer({
  storage: posterStorage,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype) && ALLOWED_IMAGE_EXTENSIONS.has(ext)) {
      cb(null, true);
      return;
    }

    cb(
      new ValidationError('The given data was invalid.', {
        image: ['Invalid image file type. Allowed: jpg, jpeg, png, webp, gif'],
      })
    );
  },
});

export function handlePosterUpload(req: Request, res: Response, next: NextFunction): void {
  const contentType = req.headers['content-type'] ?? '';
  if (!contentType.includes('multipart/form-data')) {
    next();
    return;
  }

  posterUpload.single('image')(req, res, (err: unknown) => {
    if (err instanceof multer.MulterError) {
      next(
        new ValidationError('File upload failed', {
          image: [err.message],
        })
      );
      return;
    }
    if (err) {
      next(err);
      return;
    }
    next();
  });
}

export function getRelativePosterImagePath(file: Express.Multer.File): string {
  return `posters/${file.filename}`;
}

export function removeUploadedPosterFile(file: Express.Multer.File | undefined): void {
  if (!file) {
    return;
  }
  const resolvedRoot = path.resolve(postersUploadsDir);
  const resolvedFile = path.resolve(file.path);
  if (resolvedFile.startsWith(`${resolvedRoot}${path.sep}`) && fs.existsSync(resolvedFile)) {
    fs.unlinkSync(resolvedFile);
  }
}

export class LocalPosterFileStorage implements IPosterFileStorage {
  async deleteFile(storedPath: string | null | undefined): Promise<void> {
    if (!storedPath) {
      return;
    }

    const normalized = storedPath
      .trim()
      .replace(/^\/?storage\/posters\//, '')
      .replace(/^public\//, '')
      .replace(/^posters\//, '')
      .replace(/^\/+/, '');

    if (!normalized) {
      return;
    }

    const resolvedRoot = path.resolve(postersUploadsDir);
    const resolvedTarget = path.resolve(resolvedRoot, normalized);

    if (!resolvedTarget.startsWith(`${resolvedRoot}${path.sep}`)) {
      return;
    }

    if (fs.existsSync(resolvedTarget)) {
      await fs.promises.unlink(resolvedTarget);
    }
  }
}

