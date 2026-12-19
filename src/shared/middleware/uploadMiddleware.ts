import { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';

const memoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
});

export function handleOptionalProfilePic(req: Request, res: Response, next: NextFunction): void {
  const contentType = req.headers['content-type'] ?? '';
  if (!contentType.includes('multipart/form-data')) {
    next();
    return;
  }

  memoryUpload.single('profile_pic')(req, res, (err: unknown) => {
    if (err) {
      next(err);
      return;
    }
    next();
  });
}

const programsUploadsDir = path.join(process.cwd(), 'uploads', 'programs');
if (!fs.existsSync(programsUploadsDir)) {
  fs.mkdirSync(programsUploadsDir, { recursive: true });
}

const programStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, programsUploadsDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${file.fieldname}-${uniqueSuffix}${ext}`);
  },
});

const programUpload = multer({
  storage: programStorage,
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
});

export function handleProgramUpload(req: Request, res: Response, next: NextFunction): void {
  const contentType = req.headers['content-type'] ?? '';
  if (!contentType.includes('multipart/form-data')) {
    next();
    return;
  }

  programUpload.fields([
    { name: 'icon', maxCount: 1 },
    { name: 'cover_image', maxCount: 1 },
  ])(req, res, (err: unknown) => {
    if (err) {
      next(err);
      return;
    }
    next();
  });
}

const sectionsUploadsDir = path.join(process.cwd(), 'uploads', 'sections');
if (!fs.existsSync(sectionsUploadsDir)) {
  fs.mkdirSync(sectionsUploadsDir, { recursive: true });
}

const sectionStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, sectionsUploadsDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${file.fieldname}-${uniqueSuffix}${ext}`);
  },
});

const sectionUpload = multer({
  storage: sectionStorage,
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
});

export function handleSectionUpload(req: Request, res: Response, next: NextFunction): void {
  const contentType = req.headers['content-type'] ?? '';
  if (!contentType.includes('multipart/form-data')) {
    next();
    return;
  }

  sectionUpload.fields([
    { name: 'icon', maxCount: 1 },
    { name: 'cover_image', maxCount: 1 },
  ])(req, res, (err: unknown) => {
    if (err) {
      next(err);
      return;
    }
    next();
  });
}

const topicsUploadsDir = path.join(process.cwd(), 'uploads', 'topics');
if (!fs.existsSync(topicsUploadsDir)) {
  fs.mkdirSync(topicsUploadsDir, { recursive: true });
}

const topicStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, topicsUploadsDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${file.fieldname}-${uniqueSuffix}${ext}`);
  },
});

const topicUpload = multer({
  storage: topicStorage,
  limits: {
    fileSize: 50 * 1024 * 1024,
  },
});

export function handleTopicUpload(req: Request, res: Response, next: NextFunction): void {
  const contentType = req.headers['content-type'] ?? '';
  if (!contentType.includes('multipart/form-data')) {
    next();
    return;
  }

  topicUpload.fields([
    { name: 'cover_image', maxCount: 1 },
    { name: 'file_upload', maxCount: 1 },
    { name: 'file', maxCount: 1 },
  ])(req, res, (err: unknown) => {
    if (err) {
      next(err);
      return;
    }
    next();
  });
}

const addonIconsDir = path.join(process.cwd(), 'uploads', 'addon_courses', 'icons');
const addonCoversDir = path.join(process.cwd(), 'uploads', 'addon_courses', 'cover_images');
const addonThumbnailsDir = path.join(process.cwd(), 'uploads', 'addon_courses', 'video_thumbnails');

for (const dir of [addonIconsDir, addonCoversDir, addonThumbnailsDir]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

const addonCourseStorage = multer.diskStorage({
  destination: (_req, file, cb) => {
    if (file.fieldname === 'icon') {
      cb(null, addonIconsDir);
      return;
    }
    if (file.fieldname === 'cover_image') {
      cb(null, addonCoversDir);
      return;
    }
    cb(null, addonThumbnailsDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeField = file.fieldname.replace(/[^a-zA-Z0-9_-]/g, '_');
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${safeField}-${uniqueSuffix}${ext}`);
  },
});

const ALLOWED_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const ALLOWED_ICON_COVER_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.svg', '.webp']);

const addonCourseUpload = multer({
  storage: addonCourseStorage,
  limits: {
    fileSize: 4 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (file.fieldname === 'icon' || file.fieldname === 'cover_image') {
      if (!ALLOWED_ICON_COVER_EXTENSIONS.has(ext)) {
        cb(new Error(`Invalid file type for ${file.fieldname}. Allowed: jpg, jpeg, png, svg, webp`));
        return;
      }
      cb(null, true);
      return;
    }

    if (file.fieldname === 'thumbnail' || /^videos\[\d+\]\[thumbnail\]$/.test(file.fieldname)) {
      if (!ALLOWED_IMAGE_EXTENSIONS.has(ext)) {
        cb(new Error('Invalid thumbnail file type. Allowed: jpg, jpeg, png, webp'));
        return;
      }
      cb(null, true);
      return;
    }

    cb(new Error(`Unexpected file field: ${file.fieldname}`));
  },
});

export function handleAddonCourseUpload(req: Request, res: Response, next: NextFunction): void {
  const contentType = req.headers['content-type'] ?? '';
  if (!contentType.includes('multipart/form-data')) {
    next();
    return;
  }

  addonCourseUpload.any()(req, res, (err: unknown) => {
    if (err) {
      next(err);
      return;
    }
    next();
  });
}
