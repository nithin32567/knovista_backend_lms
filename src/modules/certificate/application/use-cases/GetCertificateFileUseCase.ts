import fs from 'fs/promises';
import path from 'path';
import { AppError } from '../../../../shared/errors/AppError';
import { NotFoundError } from '../../../../shared/errors/NotFoundError';
import { ICertificateRepository } from '../../domain/repositories/ICertificateRepository';

export interface CertificateFileOutput {
  fullPath: string;
  fileName: string;
}

export class GetCertificateFileUseCase {
  constructor(
    private readonly certificateRepo: ICertificateRepository,
    private readonly uploadsRoot: string = path.resolve(process.cwd(), 'uploads')
  ) {}

  async execute(certificateId: number): Promise<CertificateFileOutput> {
    const certificate = await this.certificateRepo.findByIdWithRelations(
      certificateId
    );
    if (!certificate || !certificate.certificateFilePath) {
      throw new NotFoundError('Certificate not found');
    }

    const normalizedRoot = path.resolve(this.uploadsRoot);
    const cleaned = certificate.certificateFilePath.replace(/^\/+/, '');
    const fullPath = path.resolve(normalizedRoot, cleaned);

    if (!fullPath.startsWith(`${normalizedRoot}${path.sep}`)) {
      throw new AppError('Invalid certificate file path', 400, 'INVALID_FILE_PATH');
    }

    try {
      await fs.access(fullPath);
    } catch {
      throw new NotFoundError('File not found');
    }

    return {
      fullPath,
      fileName: path.basename(fullPath),
    };
  }
}

