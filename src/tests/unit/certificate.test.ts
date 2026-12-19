import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  CertificateType,
  StudentSectionCertificate,
} from '../../modules/certificate/domain/entities/Certificate';
import { ICertificateRepository } from '../../modules/certificate/domain/repositories/ICertificateRepository';
import {
  ICertificateMailer,
  ICertificateWhatsappNotifier,
} from '../../modules/certificate/application/ports/ICertificateMailer';
import { ICertificatePdfGenerator } from '../../modules/certificate/application/ports/ICertificatePdfGenerator';
import { ListCertificateTypesUseCase } from '../../modules/certificate/application/use-cases/ListCertificateTypesUseCase';
import { ListCertificatesUseCase } from '../../modules/certificate/application/use-cases/ListCertificatesUseCase';
import { CreateCertificateUseCase } from '../../modules/certificate/application/use-cases/CreateCertificateUseCase';
import { GenerateCertificatePdfUseCase } from '../../modules/certificate/application/use-cases/GenerateCertificatePdfUseCase';
import { SendCertificateEmailUseCase } from '../../modules/certificate/application/use-cases/SendCertificateEmailUseCase';
import { GetCertificateFileUseCase } from '../../modules/certificate/application/use-cases/GetCertificateFileUseCase';
import { renderCertificateHtml } from '../../modules/certificate/infrastructure/pdf/certificateTemplates';
import { NotFoundError } from '../../shared/errors/NotFoundError';
import { AppError } from '../../shared/errors/AppError';

function createSampleCertificate(
  overrides: Partial<ConstructorParameters<typeof StudentSectionCertificate>[0]> = {}
): StudentSectionCertificate {
  return new StudentSectionCertificate({
    id: 10,
    studentSectionId: 20,
    certificateTypeId: 1,
    certificateNumber: 'KNV/IN/2026/0090',
    startDate: new Date('2026-01-01'),
    endDate: new Date('2026-06-01'),
    isPlacementNeeded: true,
    certificateFilePath: null,
    emailSentAt: null,
    status: 'pending',
    createdBy: 1,
    updatedBy: null,
    createdAt: new Date('2026-06-02T10:00:00Z'),
    updatedAt: new Date('2026-06-02T10:00:00Z'),
    student: {
      id: 5,
      firstName: 'Asha',
      lastName: 'Nair',
      email: 'asha@example.com',
      mobileNo: '9876543210',
      gender: 'Female',
      loginStatus: true,
    },
    certificateType: {
      id: 1,
      name: 'Internship Certificate',
    },
    batch: {
      id: 3,
      name: 'Batch Alpha',
      placementOfficerId: 7,
      tutorId: 8,
    },
    section: {
      id: 2,
      name: 'Full Stack Web',
      position: 'Full Stack Developer',
    },
    program: {
      id: 1,
      name: 'Software Engineering',
    },
    ...overrides,
  });
}

function createMockRepo(): ICertificateRepository {
  return {
    listTypes: vi.fn(),
    findTypeById: vi.fn(),
    studentSectionExists: vi.fn(),
    listCertificates: vi.fn(),
    findByIdWithRelations: vi.fn(),
    createWithSequentialNumber: vi.fn(),
    ensureCertificateNumber: vi.fn(),
    markGenerated: vi.fn(),
    markEmailSent: vi.fn(),
  };
}

describe('Certificate Module Unit Tests', () => {
  let tmpUploadsRoot: string;

  beforeEach(async () => {
    tmpUploadsRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'knovista-cert-test-'));
  });

  afterEach(async () => {
    await fs.rm(tmpUploadsRoot, { recursive: true, force: true });
  });

  it('ListCertificateTypesUseCase returns formatted certificate types', async () => {
    const repo = createMockRepo();
    vi.mocked(repo.listTypes).mockResolvedValue([
      new CertificateType({
        id: 1,
        name: 'Internship Certificate',
        status: 'active',
        createdAt: new Date('2026-01-01T00:00:00Z'),
        updatedAt: new Date('2026-01-01T00:00:00Z'),
      }),
    ]);

    const useCase = new ListCertificateTypesUseCase(repo);
    const result = await useCase.execute('active');

    expect(repo.listTypes).toHaveBeenCalledWith('active');
    expect(result).toEqual([
      {
        id: 1,
        name: 'Internship Certificate',
        status: 'active',
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:00.000Z',
      },
    ]);
  });

  it('ListCertificatesUseCase normalizes filters, builds pagination, and builds file URL', async () => {
    const repo = createMockRepo();
    vi.mocked(repo.listCertificates).mockResolvedValue({
      items: [
        createSampleCertificate({
          id: 42,
          certificateFilePath: 'certificates/certificate_42_123.pdf',
          status: 'generated',
        }),
      ],
      total: 1,
    });

    const useCase = new ListCertificatesUseCase(repo);
    const result = await useCase.execute(
      {
        page: 1,
        per_page: 10,
        keyword: '  ASHA ',
        batch_name: '   ',
      },
      { userId: 1, roleName: 'Admin' },
      'http://127.0.0.1:8000/'
    );

    expect(repo.listCertificates).toHaveBeenCalledWith(
      expect.objectContaining({
        keyword: 'asha',
        batchName: undefined,
        page: 1,
        perPage: 10,
      })
    );
    expect(result.data[0]?.certificate_file_path).toBe(
      'http://127.0.0.1:8000/api/certificate-files/42'
    );
    expect(result.pagination).toEqual({
      current_page: 1,
      last_page: 1,
      per_page: 10,
      total: 1,
      from: 1,
      to: 1,
    });
  });

  it('CreateCertificateUseCase throws NotFoundError when student section or type is missing', async () => {
    const repo = createMockRepo();
    vi.mocked(repo.studentSectionExists).mockResolvedValue(false);

    const useCase = new CreateCertificateUseCase(repo);
    await expect(
      useCase.execute(
        {
          student_section_id: 99,
          certificate_type_id: 1,
          is_placement_needed: true,
        },
        1
      )
    ).rejects.toBeInstanceOf(NotFoundError);

    vi.mocked(repo.studentSectionExists).mockResolvedValue(true);
    vi.mocked(repo.findTypeById).mockResolvedValue(null);

    await expect(
      useCase.execute(
        {
          student_section_id: 20,
          certificate_type_id: 99,
          is_placement_needed: false,
        },
        1
      )
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('GenerateCertificatePdfUseCase renders PDF, writes file, and updates repository', async () => {
    const repo = createMockRepo();
    const cert = createSampleCertificate({ id: 15, certificateNumber: null });
    vi.mocked(repo.findByIdWithRelations).mockResolvedValue(cert);
    vi.mocked(repo.ensureCertificateNumber).mockResolvedValue('KNV/IN/2026/0091');
    vi.mocked(repo.markGenerated).mockResolvedValue(
      createSampleCertificate({
        id: 15,
        certificateNumber: 'KNV/IN/2026/0091',
        status: 'generated',
      })
    );

    const pdfGenerator: ICertificatePdfGenerator = {
      generate: vi.fn().mockResolvedValue(Buffer.from('%PDF-1.4 mock')),
    };

    const useCase = new GenerateCertificatePdfUseCase(
      repo,
      pdfGenerator,
      tmpUploadsRoot
    );
    const result = await useCase.execute(15, 2, 'http://127.0.0.1:8000');

    expect(result.certificate_id).toBe(15);
    expect(result.certificate_number).toBe('KNV/IN/2026/0091');
    expect(result.file_path).toMatch(/^certificates\/certificate_15_\d+\.pdf$/);
    expect(result.file_url).toBe('http://127.0.0.1:8000/api/certificate-files/15');

    const written = await fs.readFile(path.join(tmpUploadsRoot, result.file_path));
    expect(written.toString()).toBe('%PDF-1.4 mock');
  });

  it('SendCertificateEmailUseCase sends email, updates status, and ignores non-fatal WhatsApp errors', async () => {
    const repo = createMockRepo();
    const relativePath = 'certificates/cert_10.pdf';
    await fs.mkdir(path.join(tmpUploadsRoot, 'certificates'), { recursive: true });
    await fs.writeFile(path.join(tmpUploadsRoot, relativePath), 'pdf-bytes');

    vi.mocked(repo.findByIdWithRelations).mockResolvedValue(
      createSampleCertificate({
        id: 10,
        certificateFilePath: relativePath,
      })
    );

    const mailer: ICertificateMailer = {
      send: vi.fn().mockResolvedValue(undefined),
    };
    const whatsapp: ICertificateWhatsappNotifier = {
      notifyIssued: vi.fn().mockRejectedValue(new Error('WhatsApp down')),
    };

    const useCase = new SendCertificateEmailUseCase(
      repo,
      mailer,
      whatsapp,
      tmpUploadsRoot
    );
    const res = await useCase.execute({ certificate_id: 10, message: 'Well done' });

    expect(res).toEqual({ email: 'asha@example.com' });
    expect(mailer.send).toHaveBeenCalledTimes(1);
    expect(repo.markEmailSent).toHaveBeenCalledWith(10, expect.any(Date));
    expect(whatsapp.notifyIssued).toHaveBeenCalledTimes(1);
  });

  it('SendCertificateEmailUseCase throws 400 when PDF has not been generated', async () => {
    const repo = createMockRepo();
    vi.mocked(repo.findByIdWithRelations).mockResolvedValue(
      createSampleCertificate({ certificateFilePath: null })
    );

    const useCase = new SendCertificateEmailUseCase(
      repo,
      { send: vi.fn() },
      { notifyIssued: vi.fn() },
      tmpUploadsRoot
    );

    await expect(useCase.execute({ certificate_id: 10 })).rejects.toBeInstanceOf(
      AppError
    );
  });

  it('GetCertificateFileUseCase blocks path traversal outside uploads root', async () => {
    const repo = createMockRepo();
    vi.mocked(repo.findByIdWithRelations).mockResolvedValue(
      createSampleCertificate({ certificateFilePath: '../../etc/passwd' })
    );

    const useCase = new GetCertificateFileUseCase(repo, tmpUploadsRoot);
    await expect(useCase.execute(10)).rejects.toBeInstanceOf(AppError);
  });

  it('renderCertificateHtml renders pursuing, completion, and default templates with escaping', async () => {
    const baseInput = {
      certificateId: 1,
      certificateNumber: 'KNV/IN/2026/0090',
      studentFirstName: 'Asha <script>',
      studentLastName: 'Nair',
      studentGender: 'Female',
      sectionName: 'Node.js Mastery',
      sectionPosition: 'Engineer',
      programName: 'Backend',
      startDate: new Date('2026-01-10'),
      endDate: new Date('2026-06-10'),
      issuedDate: new Date('2026-06-15'),
    };

    const pursuingHtml = await renderCertificateHtml({
      ...baseInput,
      certificateTypeName: 'Pursuing Certificate',
    });
    expect(pursuingHtml).toContain('is currently pursuing');
    expect(pursuingHtml).toContain('Asha &lt;script&gt; Nair');

    const completionHtml = await renderCertificateHtml({
      ...baseInput,
      certificateTypeName: 'Course Completion Certificate',
    });
    expect(completionHtml).toContain('Course Completion Certificate');
    expect(completionHtml).toContain('She has successfully achieved');

    const defaultHtml = await renderCertificateHtml({
      ...baseInput,
      certificateTypeName: 'Internship Certificate',
    });
    expect(defaultHtml).toContain('as an <b>Engineer</b>');
    expect(defaultHtml).toContain('KNV/IN/2026/0090');
  });
});

