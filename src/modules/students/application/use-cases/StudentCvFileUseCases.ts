import fs from 'fs';
import path from 'path';
import { NotFoundError } from '../../../../shared/errors/NotFoundError';
import { IStudentCvRepository } from '../../domain/repositories/IStudentCvRepository';
import {
  StudentCvAccessPolicy,
  StudentCvActor,
} from '../services/StudentCvAccessPolicy';

export interface StudentCvFileResult {
  cv_file_path: string;
  cv_file_url: string;
}

function buildCvPublicUrl(appUrl: string, relativePath: string): string {
  const normalizedBase = appUrl.replace(/\/+$/, '');
  const normalizedPath = relativePath.replace(/^\/+/, '');
  return `${normalizedBase}/storage/${normalizedPath}`;
}

function resolveStoredFilePath(storageRoot: string, relativePath: string): string {
  const normalizedRoot = path.resolve(storageRoot);
  const resolvedPath = path.resolve(normalizedRoot, relativePath.replace(/^\/+/, ''));
  if (!resolvedPath.startsWith(`${normalizedRoot}${path.sep}`)) {
    throw new NotFoundError('File not found');
  }
  return resolvedPath;
}

function safeUnlink(storageRoot: string, relativePath: string | null): void {
  if (!relativePath) {
    return;
  }
  try {
    const absolutePath = resolveStoredFilePath(storageRoot, relativePath);
    if (fs.existsSync(absolutePath)) {
      fs.unlinkSync(absolutePath);
    }
  } catch {
    return;
  }
}

export class UploadStudentCvUseCase {
  constructor(
    private readonly studentCvRepository: IStudentCvRepository,
    private readonly accessPolicy: StudentCvAccessPolicy,
    private readonly appUrl: string,
    private readonly storageRoot: string
  ) {}

  async execute(
    actor: StudentCvActor,
    studentId: number,
    newRelativePath: string
  ): Promise<StudentCvFileResult> {
    try {
      await this.accessPolicy.requireAnyPermission(actor, ['cv.create', 'cv.edit']);
      await this.accessPolicy.assertCanAccessStudent(actor, studentId);

      const student = await this.studentCvRepository.findStudentCvById(studentId);
      if (!student) {
        throw new NotFoundError('Student not found');
      }

      const previousPath = student.cvFilePath;
      await this.studentCvRepository.updateCvFilePath(studentId, newRelativePath);

      if (previousPath && previousPath !== newRelativePath) {
        safeUnlink(this.storageRoot, previousPath);
      }

      return {
        cv_file_path: newRelativePath,
        cv_file_url: buildCvPublicUrl(this.appUrl, newRelativePath),
      };
    } catch (error) {
      safeUnlink(this.storageRoot, newRelativePath);
      throw error;
    }
  }
}

export class GetStudentCvFileUseCase {
  constructor(
    private readonly studentCvRepository: IStudentCvRepository,
    private readonly accessPolicy: StudentCvAccessPolicy,
    private readonly appUrl: string,
    private readonly storageRoot: string
  ) {}

  async execute(actor: StudentCvActor, studentId: number): Promise<StudentCvFileResult> {
    await this.accessPolicy.requireAnyPermission(actor, ['cv.view']);
    await this.accessPolicy.assertCanAccessStudent(actor, studentId);

    const student = await this.studentCvRepository.findStudentCvById(studentId);
    if (!student || !student.cvFilePath) {
      throw new NotFoundError('CV not found');
    }

    const absolutePath = resolveStoredFilePath(this.storageRoot, student.cvFilePath);
    if (!fs.existsSync(absolutePath)) {
      throw new NotFoundError('File not found');
    }

    return {
      cv_file_path: student.cvFilePath,
      cv_file_url: buildCvPublicUrl(this.appUrl, student.cvFilePath),
    };
  }
}

export class DeleteStudentCvUseCase {
  constructor(
    private readonly studentCvRepository: IStudentCvRepository,
    private readonly accessPolicy: StudentCvAccessPolicy,
    private readonly storageRoot: string
  ) {}

  async execute(actor: StudentCvActor, studentId: number): Promise<void> {
    await this.accessPolicy.requireAnyPermission(actor, ['cv.delete']);
    await this.accessPolicy.assertCanAccessStudent(actor, studentId);

    const student = await this.studentCvRepository.findStudentCvById(studentId);
    if (!student || !student.cvFilePath) {
      throw new NotFoundError('CV not found');
    }

    const previousPath = student.cvFilePath;
    await this.studentCvRepository.updateCvFilePath(studentId, null);
    safeUnlink(this.storageRoot, previousPath);
  }
}

