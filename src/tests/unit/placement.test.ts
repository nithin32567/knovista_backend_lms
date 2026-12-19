import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '../../shared/errors/AppError';
import { ForbiddenError } from '../../shared/errors/ForbiddenError';
import { NotFoundError } from '../../shared/errors/NotFoundError';
import { GetRolePermissionsUseCase } from '../../modules/users/application/use-cases/GetRolePermissionsUseCase';
import { PlacementCompany } from '../../modules/placement/domain/entities/PlacementCompany';
import { PlacementDetail } from '../../modules/placement/domain/entities/PlacementDetail';
import {
  PlacementType,
  StudentSectionPlacement,
  StudentSectionPlacementFeedback,
} from '../../modules/placement/domain/entities/PlacementFeedback';
import { IPlacementCompanyRepository } from '../../modules/placement/domain/repositories/IPlacementCompanyRepository';
import { IPlacementFeedbackRepository } from '../../modules/placement/domain/repositories/IPlacementFeedbackRepository';
import { IPlacementMailer } from '../../modules/placement/application/ports/IPlacementMailer';
import { IPlacementNotifier } from '../../modules/placement/application/ports/IPlacementNotifier';
import { IPlacementTermsPdfGenerator } from '../../modules/placement/application/ports/IPlacementTermsPdfGenerator';
import {
  PlacementAccessPolicy,
  PlacementActor,
} from '../../modules/placement/application/services/PlacementAccessPolicy';
import { ApprovePlacementCompanyAuthUseCase } from '../../modules/placement/application/use-cases/company/ApprovePlacementCompanyAuthUseCase';
import { CreatePlacementCompanyUseCase } from '../../modules/placement/application/use-cases/company/CreatePlacementCompanyUseCase';
import { SoftDeletePlacementCompanyUseCase } from '../../modules/placement/application/use-cases/company/SoftDeletePlacementCompanyUseCase';
import { AssignStudentToCompanyUseCase } from '../../modules/placement/application/use-cases/interview/AssignStudentToCompanyUseCase';
import { ChangePlacementDetailStatusUseCase } from '../../modules/placement/application/use-cases/interview/ChangePlacementDetailStatusUseCase';
import { ListPlacementFeedbacksUseCase } from '../../modules/placement/application/use-cases/feedback/ListPlacementFeedbacksUseCase';
import { SavePlacementFeedbackUseCase } from '../../modules/placement/application/use-cases/feedback/SavePlacementFeedbackUseCase';
import { SendPlacementTermsEmailUseCase } from '../../modules/placement/application/use-cases/feedback/SendPlacementTermsEmailUseCase';
import { renderPlacementTermsHtml } from '../../modules/placement/infrastructure/pdf/placementTermsTemplate';

function sampleCompany(
  overrides: Partial<ConstructorParameters<typeof PlacementCompany>[0]> = {}
): PlacementCompany {
  return new PlacementCompany({
    id: 1,
    name: 'Acme Tech',
    noOfVaccancies: 5,
    date: new Date('2026-12-20'),
    contactPerson: 'Jane Doe',
    contactNumber: '9876543210',
    intershipProgram: 2,
    email: 'hr@acme.test',
    location: 'Kochi',
    salaryPackage: '25000',
    jobDescription: 'Backend role',
    status: 'active',
    createdBy: 10,
    createdUser: 'Placement Officer',
    updatedBy: 10,
    authStatus: 'pending',
    authAt: null,
    authBy: null,
    createdAt: new Date('2026-12-17T10:00:00Z'),
    updatedAt: new Date('2026-12-17T10:00:00Z'),
    ...overrides,
  });
}

function sampleDetail(
  overrides: Partial<ConstructorParameters<typeof PlacementDetail>[0]> = {}
): PlacementDetail {
  return new PlacementDetail({
    id: 11,
    placementCompanyId: 1,
    studentId: 77,
    remarks: 'Initial remark',
    status: 'pending',
    interviewDate: null,
    secondRemarks: null,
    secondStatus: null,
    secondInterview: null,
    secondCreatedBy: null,
    secondCreatedAt: null,
    thirdRemarks: null,
    thirdStatus: null,
    thirdInterview: null,
    thirdCreatedBy: null,
    thirdCreatedAt: null,
    createdBy: 10,
    createdUser: 'Placement Officer',
    updatedBy: null,
    createdAt: new Date('2026-12-17T10:00:00Z'),
    updatedAt: new Date('2026-12-17T10:00:00Z'),
    student: {
      id: 77,
      name: 'Rahul Nair',
      email: 'rahul@example.com',
    },
    ...overrides,
  });
}

function createMockCompanyRepo(): IPlacementCompanyRepository {
  return {
    sectionExists: vi.fn(),
    studentExists: vi.fn(),
    listCompanies: vi.fn(),
    findCompanyById: vi.fn(),
    createCompany: vi.fn(),
    updateCompany: vi.fn(),
    approveCompanyAuthStatus: vi.fn(),
    softDeleteCompany: vi.fn(),
    isStudentAssignedToCompany: vi.fn(),
    assignStudent: vi.fn(),
    findDetailById: vi.fn(),
    updateDetailRoundStatus: vi.fn(),
    fetchDetailsByCompanyId: vi.fn(),
  };
}

function createMockFeedbackRepo(): IPlacementFeedbackRepository {
  return {
    listPlacementTypes: vi.fn(),
    findPlacementTypeById: vi.fn(),
    findStudentSectionForStudent: vi.fn(),
    findStudentSectionById: vi.fn(),
    findOrCreateSectionPlacement: vi.fn(),
    createFeedback: vi.fn(),
    listPlacementsForStudentSection: vi.fn(),
    listFeedbacksForPlacementIds: vi.fn(),
    findFeedbackById: vi.fn(),
    deleteFeedbackById: vi.fn(),
    findPlacementEmailContext: vi.fn(),
    markPlacementEmailSent: vi.fn(),
    institutionUserExists: vi.fn(),
    batchExists: vi.fn(),
    listPlacementOfficerStudents: vi.fn(),
  };
}

function createMockNotifier(): IPlacementNotifier {
  return {
    notifyCompanyApprovers: vi.fn().mockResolvedValue(undefined),
    notifyStudent: vi.fn().mockResolvedValue(undefined),
  };
}

describe('Placement Module Unit Tests', () => {
  const adminActor: PlacementActor = { id: 1, type: 'institution_user', role: 'Admin' };
  const officerActor: PlacementActor = { id: 2, type: 'institution_user', role: 'Placement Officer' };
  const tutorActor: PlacementActor = { id: 3, type: 'institution_user', role: 'Tutor' };
  const accessPolicy = new PlacementAccessPolicy(new GetRolePermissionsUseCase());

  let tmpUploadsRoot: string;

  beforeEach(async () => {
    tmpUploadsRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'knovista-placement-test-'));
  });

  afterEach(async () => {
    await fs.rm(tmpUploadsRoot, { recursive: true, force: true });
  });

  it('CreatePlacementCompanyUseCase notifies approvers for pending company and rejects Tutor', async () => {
    const repo = createMockCompanyRepo();
    const notifier = createMockNotifier();
    vi.mocked(repo.sectionExists).mockResolvedValue(true);
    vi.mocked(repo.createCompany).mockResolvedValue(sampleCompany());

    const useCase = new CreatePlacementCompanyUseCase(repo, accessPolicy, notifier);

    await expect(
      useCase.execute(tutorActor, {
        name: 'Forbidden Co',
        status: 'active',
        auth_status: 'pending',
      })
    ).rejects.toBeInstanceOf(ForbiddenError);

    const created = await useCase.execute(officerActor, {
      name: 'Acme Tech',
      intership_program: 2,
      status: 'active',
      auth_status: 'pending',
    });

    expect(created.name).toBe('Acme Tech');
    expect(notifier.notifyCompanyApprovers).toHaveBeenCalledTimes(1);
    expect(repo.createCompany).toHaveBeenCalledWith(
      expect.objectContaining({
        createdBy: officerActor.id,
        updatedBy: officerActor.id,
      })
    );
  });

  it('CreatePlacementCompanyUseCase throws NotFoundError for missing section', async () => {
    const repo = createMockCompanyRepo();
    const notifier = createMockNotifier();
    vi.mocked(repo.sectionExists).mockResolvedValue(false);

    const useCase = new CreatePlacementCompanyUseCase(repo, accessPolicy, notifier);
    await expect(
      useCase.execute(adminActor, {
        name: 'Acme Tech',
        intership_program: 999,
        status: 'active',
        auth_status: 'pending',
      })
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it('ApprovePlacementCompanyAuthUseCase rejects non-pending company with 409', async () => {
    const repo = createMockCompanyRepo();
    vi.mocked(repo.findCompanyById).mockResolvedValue(sampleCompany({ authStatus: 'approved' }));

    const useCase = new ApprovePlacementCompanyAuthUseCase(repo, accessPolicy);
    await expect(
      useCase.execute(adminActor, { record_id: 1, auth_status: 'approved' })
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it('SoftDeletePlacementCompanyUseCase prevents double deletion with 409', async () => {
    const repo = createMockCompanyRepo();
    vi.mocked(repo.findCompanyById).mockResolvedValue(sampleCompany({ status: 'deleted' }));

    const useCase = new SoftDeletePlacementCompanyUseCase(repo, accessPolicy);
    await expect(useCase.execute(adminActor, { record_id: 1 })).rejects.toMatchObject({
      statusCode: 409,
    });
  });

  it('AssignStudentToCompanyUseCase enforces duplicate check and notifies student', async () => {
    const repo = createMockCompanyRepo();
    const notifier = createMockNotifier();
    vi.mocked(repo.findCompanyById).mockResolvedValue(sampleCompany());
    vi.mocked(repo.studentExists).mockResolvedValue(true);
    vi.mocked(repo.isStudentAssignedToCompany).mockResolvedValueOnce(true);

    const useCase = new AssignStudentToCompanyUseCase(repo, accessPolicy, notifier);
    await expect(
      useCase.execute(officerActor, {
        record_id: 1,
        student_id: 77,
        remark: 'Good fit',
        status: 'pending',
      })
    ).rejects.toMatchObject({ statusCode: 409 });

    vi.mocked(repo.isStudentAssignedToCompany).mockResolvedValueOnce(false);
    vi.mocked(repo.assignStudent).mockResolvedValue(sampleDetail());

    const assigned = await useCase.execute(officerActor, {
      record_id: 1,
      student_id: 77,
      remark: 'Good fit',
      status: 'pending',
    });

    expect(assigned.student_id).toBe(77);
    expect(notifier.notifyStudent).toHaveBeenCalledWith(
      77,
      'Placement Assignment',
      'You have been assigned to placement company: Acme Tech',
      'placement'
    );
  });

  it('ChangePlacementDetailStatusUseCase notifies student on scheduled rounds and skips notify on hold', async () => {
    const repo = createMockCompanyRepo();
    const notifier = createMockNotifier();
    vi.mocked(repo.findDetailById).mockResolvedValue(sampleDetail());
    vi.mocked(repo.findCompanyById).mockResolvedValue(sampleCompany({ name: 'Acme Corp' }));
    vi.mocked(repo.updateDetailRoundStatus).mockResolvedValue(
      sampleDetail({ secondStatus: 'scheduled', secondInterview: new Date('2026-12-25') })
    );

    const useCase = new ChangePlacementDetailStatusUseCase(repo, accessPolicy, notifier);
    await useCase.execute(officerActor, {
      record_id: 11,
      status: 'scheduled',
      order: 'second',
      interview_date: new Date('2026-12-25T00:00:00Z'),
      remarks: 'Round 2',
    });

    expect(notifier.notifyStudent).toHaveBeenCalledWith(
      77,
      'Placement Interview Scheduled',
      "Your second interview for placement company 'Acme Corp' is scheduled on 25 Dec 2026.",
      'placement'
    );

    vi.mocked(notifier.notifyStudent).mockClear();
    await useCase.execute(officerActor, {
      record_id: 11,
      status: 'hold',
      order: 'third',
    });
    expect(notifier.notifyStudent).not.toHaveBeenCalled();
  });

  it('ListPlacementFeedbacksUseCase computes +2 month placement window and groups feedbacks', async () => {
    const repo = createMockFeedbackRepo();
    vi.mocked(repo.findStudentSectionById).mockResolvedValue({
      id: 35,
      studentId: 77,
      expectedStartDate: new Date('2026-01-31T00:00:00Z'),
    });
    vi.mocked(repo.listPlacementTypes).mockResolvedValue([
      new PlacementType({
        id: 1,
        name: 'Mock Interview',
        sendEmail: false,
        status: 'Active',
        createdAt: null,
        updatedAt: null,
      }),
      new PlacementType({
        id: 2,
        name: 'Placement Terms',
        sendEmail: true,
        status: 'Active',
        createdAt: null,
        updatedAt: null,
      }),
    ]);
    vi.mocked(repo.listPlacementsForStudentSection).mockResolvedValue([
      new StudentSectionPlacement({
        id: 90,
        studentId: 77,
        studentSectionId: 35,
        placementTypeId: 2,
        emailSendRequired: 'No',
        emailSentAt: null,
        createdBy: 1,
        createdAt: new Date('2026-02-01T10:00:00Z'),
      }),
    ]);
    vi.mocked(repo.listFeedbacksForPlacementIds).mockResolvedValue([
      new StudentSectionPlacementFeedback({
        id: 501,
        studentId: 77,
        placementId: 90,
        feedback: 'Ready for interviews',
        createdAt: new Date('2026-02-02T12:00:00Z'),
      }),
    ]);

    const useCase = new ListPlacementFeedbacksUseCase(repo, accessPolicy);
    const result = await useCase.execute(officerActor, 35);

    expect(result.from_date).toBe('2026-01-31');
    expect(result.to_date).toBe('2026-03-31');
    expect(result.placement_feedbacks).toHaveLength(2);
    expect(result.placement_feedbacks[0]?.placement_id).toBeNull();
    expect(result.placement_feedbacks[1]?.feedbacks[0]?.feedback).toBe('Ready for interviews');
  });

  it('SavePlacementFeedbackUseCase rejects mismatched student_id and student_section_id', async () => {
    const repo = createMockFeedbackRepo();
    vi.mocked(repo.findPlacementTypeById).mockResolvedValue(
      new PlacementType({
        id: 1,
        name: 'Mock Interview',
        sendEmail: false,
        status: 'Active',
        createdAt: null,
        updatedAt: null,
      })
    );
    vi.mocked(repo.findStudentSectionForStudent).mockResolvedValue({
      studentExists: true,
      sectionExists: true,
      valid: false,
    });

    const useCase = new SavePlacementFeedbackUseCase(repo, accessPolicy);
    await expect(
      useCase.execute(officerActor, {
        student_id: 77,
        student_section_id: 35,
        placement_type_id: 1,
        feedback: 'Notes',
      })
    ).rejects.toBeInstanceOf(AppError);
  });

  it('SendPlacementTermsEmailUseCase generates PDF, emails student, and marks sent', async () => {
    const repo = createMockFeedbackRepo();
    vi.mocked(repo.findPlacementEmailContext).mockResolvedValue({
      placementId: 90,
      studentId: 77,
      studentFirstName: 'Asha',
      studentLastName: 'Nair',
      studentEmail: 'asha@example.com',
      placementTypeName: 'Placement Terms',
      sendEmailEnabled: true,
      sectionName: 'Full Stack',
    });

    const pdfGenerator: IPlacementTermsPdfGenerator = {
      generate: vi.fn().mockResolvedValue(Buffer.from('%PDF-1.4 terms')),
    };
    const mailer: IPlacementMailer = {
      sendTermsEmail: vi.fn().mockResolvedValue(undefined),
    };

    const useCase = new SendPlacementTermsEmailUseCase(
      repo,
      accessPolicy,
      pdfGenerator,
      mailer,
      tmpUploadsRoot
    );

    const res = await useCase.execute(officerActor, { placement_id: 90 });
    expect(res.toEmail).toBe('asha@example.com');
    expect(res.data.placement_id).toBe(90);
    expect(mailer.sendTermsEmail).toHaveBeenCalledTimes(1);
    expect(repo.markPlacementEmailSent).toHaveBeenCalledWith(90, expect.any(Date));
  });

  it('renderPlacementTermsHtml escapes student name and renders terms content', async () => {
    const html = await renderPlacementTermsHtml({
      studentFullName: 'Asha <script>alert(1)</script>',
      placementTypeName: 'Placement Terms',
      dateFormatted: '17 Dec 2026',
    });

    expect(html).toContain('Asha &lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('Terms and Conditions:');
    expect(html).toContain('Interview Attempt Limit');
  });
});

