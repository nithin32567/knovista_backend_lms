import { randomUUID } from 'node:crypto';
import fs from 'fs';
import path from 'path';
import { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { ValidationError } from '../../../../shared/errors/ValidationError';

export const TICKET_STORAGE_ROOT = path.resolve(process.cwd(), 'uploads', 'student_tickets');
const ticketAttachmentsDir = path.join(TICKET_STORAGE_ROOT, 'attachments');
const replyAttachmentsDir = path.join(TICKET_STORAGE_ROOT, 'reply_attachments');

for (const directory of [ticketAttachmentsDir, replyAttachmentsDir]) {
  if (!fs.existsSync(directory)) {
    fs.mkdirSync(directory, { recursive: true });
  }
}

const MAX_ATTACHMENT_SIZE_BYTES = 4 * 1024 * 1024;
const MAX_CREATE_ATTACHMENTS = 5;

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.pdf', '.doc', '.docx']);
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const REPLY_FIELD_NAMES = ['reply_attachment1', 'reply_attachment2', 'reply_attachment3'] as const;
const CREATE_FIELD_NAMES = ['attachments[]', 'attachments'] as const;

const createStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, ticketAttachmentsDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '';
    const rawStudentId = req.user?.type === 'student' ? String(req.user.id) : 'student';
    cb(null, `ticket-${rawStudentId}-${Date.now()}-${randomUUID()}${safeExt}`);
  },
});

const createUpload = multer({
  storage: createStorage,
  limits: {
    fileSize: MAX_ATTACHMENT_SIZE_BYTES,
    files: MAX_CREATE_ATTACHMENTS,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(
        new ValidationError('The given data was invalid.', {
          attachments: ['Invalid file type. Allowed: jpg, jpeg, png, webp, pdf, doc, docx'],
        })
      );
      return;
    }
    cb(null, true);
  },
});

const replyStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, replyAttachmentsDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '';
    const rawId = req.params['id'];
    const safeId = rawId !== undefined && /^[0-9]+$/.test(rawId) ? rawId : 'ticket';
    cb(null, `reply-${safeId}-${Date.now()}-${randomUUID()}${safeExt}`);
  },
});

const replyUpload = multer({
  storage: replyStorage,
  limits: {
    fileSize: MAX_ATTACHMENT_SIZE_BYTES,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(
        new ValidationError('The given data was invalid.', {
          [file.fieldname]: ['Invalid file type. Allowed: jpg, jpeg, png, webp, pdf, doc, docx'],
        })
      );
      return;
    }
    cb(null, true);
  },
});

export function extractUploadedCreateFiles(req: Request): Express.Multer.File[] {
  const files = req.files as Record<string, Express.Multer.File[]> | undefined;
  if (!files) return [];
  const collected: Express.Multer.File[] = [];
  for (const fieldName of CREATE_FIELD_NAMES) {
    const fieldFiles = files[fieldName];
    if (fieldFiles) {
      collected.push(...fieldFiles);
    }
  }
  return collected;
}

export function getRelativeCreateAttachmentPath(file: Express.Multer.File): string {
  return `student_tickets/attachments/${file.filename}`;
}

export function cleanupUploadedCreateFiles(files: Express.Multer.File[]): void {
  const root = path.resolve(ticketAttachmentsDir);
  for (const file of files) {
    const resolved = path.resolve(file.path);
    if (resolved.startsWith(`${root}${path.sep}`) && fs.existsSync(resolved)) {
      fs.unlink(resolved, () => undefined);
    }
  }
}

export function handleTicketCreateUpload(req: Request, res: Response, next: NextFunction): void {
  const contentType = req.headers['content-type'] ?? '';
  if (!contentType.includes('multipart/form-data')) {
    next();
    return;
  }

  createUpload.fields([
    { name: 'attachments[]', maxCount: MAX_CREATE_ATTACHMENTS },
    { name: 'attachments', maxCount: MAX_CREATE_ATTACHMENTS },
  ])(req, res, (err: unknown) => {
    if (err) {
      cleanupUploadedCreateFiles(extractUploadedCreateFiles(req));
      if (err instanceof multer.MulterError) {
        next(
          new ValidationError('The given data was invalid.', {
            attachments: [err.message],
          })
        );
        return;
      }
      next(err);
      return;
    }

    const uploaded = extractUploadedCreateFiles(req);
    if (uploaded.length > MAX_CREATE_ATTACHMENTS) {
      cleanupUploadedCreateFiles(uploaded);
      next(
        new ValidationError('The given data was invalid.', {
          attachments: ['Maximum 5 attachments are allowed.'],
        })
      );
      return;
    }
    next();
  });
}

export function extractUploadedReplyFiles(req: Request): Express.Multer.File[] {
  const files = req.files as Record<string, Express.Multer.File[]> | undefined;
  if (!files) return [];
  const collected: Express.Multer.File[] = [];
  for (const fieldName of REPLY_FIELD_NAMES) {
    const file = files[fieldName]?.[0];
    if (file) collected.push(file);
  }
  return collected;
}

export function getRelativeReplyAttachmentPath(file: Express.Multer.File): string {
  return `student_tickets/reply_attachments/${file.filename}`;
}

export function cleanupUploadedReplyFiles(files: Express.Multer.File[]): void {
  const root = path.resolve(replyAttachmentsDir);
  for (const file of files) {
    const resolved = path.resolve(file.path);
    if (resolved.startsWith(`${root}${path.sep}`) && fs.existsSync(resolved)) {
      fs.unlink(resolved, () => undefined);
    }
  }
}

export function deleteStoredReplyAttachments(storedPaths: string[]): void {
  const prefix = 'student_tickets/reply_attachments/';
  const root = path.resolve(replyAttachmentsDir);
  for (const storedPath of storedPaths) {
    const normalized = storedPath.replace(/^public\//, '');
    if (!normalized.startsWith(prefix)) continue;
    const filename = normalized.slice(prefix.length);
    if (!filename || filename === '.' || filename === '..' || /[\/\\]/.test(filename)) continue;
    const resolved = path.resolve(root, filename);
    if (resolved.startsWith(`${root}${path.sep}`) && fs.existsSync(resolved)) {
      fs.unlink(resolved, () => undefined);
    }
  }
}

export function handleTicketReplyUpload(req: Request, res: Response, next: NextFunction): void {
  const contentType = req.headers['content-type'] ?? '';
  if (!contentType.includes('multipart/form-data')) {
    next();
    return;
  }

  replyUpload.fields([
    { name: 'reply_attachment1', maxCount: 1 },
    { name: 'reply_attachment2', maxCount: 1 },
    { name: 'reply_attachment3', maxCount: 1 },
  ])(req, res, (err: unknown) => {
    if (err) {
      cleanupUploadedReplyFiles(extractUploadedReplyFiles(req));
      if (err instanceof multer.MulterError) {
        next(
          new ValidationError('The given data was invalid.', {
            [err.field ?? 'attachments']: [err.message],
          })
        );
        return;
      }
      next(err);
      return;
    }
    next();
  });
}

