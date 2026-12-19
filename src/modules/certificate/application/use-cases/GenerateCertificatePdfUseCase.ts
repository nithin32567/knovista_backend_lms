import fs from 'fs/promises';
import path from 'path';
import { NotFoundError } from '../../../../shared/errors/NotFoundError';
import { ICertificateRepository } from '../../domain/repositories/ICertificateRepository';
import { ICertificatePdfGenerator } from '../ports/ICertificatePdfGenerator';

export interface GenerateCertificatePdfOutput {
  certificate_id: number;
  certificate_number: string;
  file_path: string;
  file_url: string;
}

export class GenerateCertificatePdfUseCase {
  constructor(
    private readonly certificateRepo: ICertificateRepository,
    private readonly pdfGenerator: ICertificatePdfGenerator,
    private readonly uploadsRoot: string = path.resolve(process.cwd(), 'uploads')
  ) {}

  async execute(
    certificateId: number,
    actorId: number,
    baseUrl: string
  ): Promise<GenerateCertificatePdfOutput> {
    const certificate = await this.certificateRepo.findByIdWithRelations(
      certificateId
    );
    if (!certificate) {
      throw new NotFoundError('Certificate not found');
    }

    if (!certificate.student) {
      throw new NotFoundError('Student not found');
    }

    const certificateNumber =
      certificate.certificateNumber && certificate.certificateNumber.trim() !== ''
        ? certificate.certificateNumber
        : await this.certificateRepo.ensureCertificateNumber(
            certificate.id,
            new Date().getFullYear()
          );

    const issuedDate = new Date();
    const pdfBuffer = await this.pdfGenerator.generate({
      certificateId: certificate.id,
      certificateNumber,
      certificateTypeName: certificate.certificateType?.name ?? '',
      studentFirstName: certificate.student.firstName,
      studentLastName: certificate.student.lastName,
      studentGender: certificate.student.gender,
      sectionName: certificate.section?.name ?? 'N/A',
      sectionPosition: certificate.section?.position ?? null,
      programName: certificate.program?.name ?? 'N/A',
      startDate: certificate.startDate,
      endDate: certificate.endDate,
      issuedDate,
    });

    const filename = `certificate_${certificate.id}_${Date.now()}.pdf`;
    const relativePath = `certificates/${filename}`;
    const certificatesDir = path.join(this.uploadsRoot, 'certificates');
    await fs.mkdir(certificatesDir, { recursive: true });
    await fs.writeFile(path.join(certificatesDir, filename), pdfBuffer);

    await this.certificateRepo.markGenerated({
      id: certificate.id,
      certificateNumber,
      certificateFilePath: relativePath,
      updatedBy: actorId,
    });

    const normalizedBaseUrl = baseUrl.replace(/\/+$/, '');
    return {
      certificate_id: certificate.id,
      certificate_number: certificateNumber,
      file_path: relativePath,
      file_url: `${normalizedBaseUrl}/api/certificate-files/${certificate.id}`,
    };
  }
}

