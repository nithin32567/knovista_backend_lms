import { describe, it, expect, vi } from 'vitest';
import { ProgramSectionBatch } from '../../modules/batch/domain/entities/ProgramSectionBatch';
import { StudentSection } from '../../modules/batch/domain/entities/StudentSection';
import { StudentSectionModule } from '../../modules/batch/domain/entities/StudentSectionModule';
import { ProgramExtension } from '../../modules/batch/domain/entities/ProgramExtension';
import { IBatchRepository } from '../../modules/batch/domain/repositories/IBatchRepository';
import { IStudentSectionRepository } from '../../modules/batch/domain/repositories/IStudentSectionRepository';
import { IProgramExtensionRepository } from '../../modules/batch/domain/repositories/IProgramExtensionRepository';

import { ListBatchesUseCase } from '../../modules/batch/application/use-cases/batches/ListBatchesUseCase';
import { CreateBatchUseCase } from '../../modules/batch/application/use-cases/batches/CreateBatchUseCase';
import { GetBatchUseCase } from '../../modules/batch/application/use-cases/batches/GetBatchUseCase';

import { ListStudentSectionsUseCase } from '../../modules/batch/application/use-cases/enrollments/ListStudentSectionsUseCase';
import { CreateStudentSectionUseCase } from '../../modules/batch/application/use-cases/enrollments/CreateStudentSectionUseCase';
import { GetStudentSectionUseCase } from '../../modules/batch/application/use-cases/enrollments/GetStudentSectionUseCase';
import { UpdateStudentSectionUseCase } from '../../modules/batch/application/use-cases/enrollments/UpdateStudentSectionUseCase';
import { DeleteStudentSectionUseCase } from '../../modules/batch/application/use-cases/enrollments/DeleteStudentSectionUseCase';
import { GetStudentMyBatchesUseCase } from '../../modules/batch/application/use-cases/enrollments/GetStudentMyBatchesUseCase';
import { GetStudentBatchModulesUseCase } from '../../modules/batch/application/use-cases/enrollments/GetStudentBatchModulesUseCase';

import { ListExtensionsUseCase } from '../../modules/batch/application/use-cases/extensions/ListExtensionsUseCase';
import { CreateExtensionUseCase } from '../../modules/batch/application/use-cases/extensions/CreateExtensionUseCase';
import { UpdateExtensionUseCase } from '../../modules/batch/application/use-cases/extensions/UpdateExtensionUseCase';

import { BatchAccessPolicy } from '../../modules/batch/application/use-cases/batches/BatchAccessPolicy';
import { AssignStudentToBatchUseCase } from '../../modules/batch/application/use-cases/enrollments/AssignStudentToBatchUseCase';
import { RemoveStudentFromBatchUseCase } from '../../modules/batch/application/use-cases/enrollments/RemoveStudentFromBatchUseCase';
import { BatchEnrollmentCompanionUseCases } from '../../modules/batch/application/use-cases/enrollments/BatchEnrollmentCompanionUseCases';
import {
  AssignStudentToBatchResult,
  IBatchEnrollmentRepository,
} from '../../modules/batch/domain/repositories/IBatchEnrollmentRepository';
import { IEnrollmentOnboardingNotifier } from '../../modules/batch/application/ports/IEnrollmentOnboardingNotifier';
import { GetRolePermissionsUseCase } from '../../modules/users/application/use-cases/GetRolePermissionsUseCase';
import { ForbiddenError } from '../../shared/errors/ForbiddenError';
import { NotFoundError } from '../../shared/errors/NotFoundError';

describe('Batch Module Unit Tests', () => {
  const dummyBatch = new ProgramSectionBatch({
    id: 1,
    sectionId: 1,
    batchName: 'Batch Alpha 2026',
    tutorId: 2,
    qaId: 3,
    placementOfficerId: 4,
    status: 'Active',
    createdBy: 1,
    updatedBy: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  const dummyStudentSection = new StudentSection({
    id: 1,
    studentId: 10,
    batchId: 1,
    startDate: new Date('2026-01-01'),
    endDate: new Date('2026-06-01'),
    status: 'Active',
    progressPercent: 25.5,
    createdBy: 1,
    updatedBy: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
    batchName: 'Batch Alpha 2026',
  });

  const dummyModule = new StudentSectionModule({
    id: 1,
    studentSectionId: 1,
    moduleId: 5,
    status: 'Unlocked',
    unlockRequested: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    moduleName: 'React Fundamentals',
  });

  const dummyExtension = new ProgramExtension({
    id: 1,
    studentSectionId: 1,
    requestedBy: 1,
    reason: 'Medical Leave for 1 month',
    extensionMonths: 1,
    status: 'Pending',
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  it('Batch Use Cases: create, list, and get', async () => {
    const mockBatchRepo: IBatchRepository = {
      findMany: vi.fn().mockResolvedValue([dummyBatch]),
      findById: vi.fn().mockResolvedValue(dummyBatch),
      create: vi.fn().mockResolvedValue(dummyBatch),
      update: vi.fn().mockResolvedValue(dummyBatch),
    };

    const listUseCase = new ListBatchesUseCase(mockBatchRepo);
    const batches = await listUseCase.execute();
    expect(batches).toHaveLength(1);
    expect(batches[0]?.batch_name).toBe('Batch Alpha 2026');

    const createUseCase = new CreateBatchUseCase(mockBatchRepo);
    const created = await createUseCase.execute({ section_id: 1, batch_name: 'Batch Alpha 2026' }, 1);
    expect(created.batch_name).toBe('Batch Alpha 2026');

    const getUseCase = new GetBatchUseCase(mockBatchRepo);
    const found = await getUseCase.execute(1);
    expect(found.tutor_id).toBe(2);
  });

  it('Enrollment Use Cases: create, list, update, and get student batches', async () => {
    const mockStudentSectionRepo: IStudentSectionRepository = {
      findMany: vi.fn().mockResolvedValue([dummyStudentSection]),
      findById: vi.fn().mockResolvedValue(dummyStudentSection),
      findByStudentAndBatch: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue(dummyStudentSection),
      update: vi.fn().mockResolvedValue(dummyStudentSection),
      delete: vi.fn().mockResolvedValue(true),
      findModules: vi.fn().mockResolvedValue([dummyModule]),
      findByStudentId: vi.fn().mockResolvedValue([dummyStudentSection]),
    };

    const mockBatchRepo: IBatchRepository = {
      findMany: vi.fn().mockResolvedValue([dummyBatch]),
      findById: vi.fn().mockResolvedValue(dummyBatch),
      create: vi.fn().mockResolvedValue(dummyBatch),
      update: vi.fn().mockResolvedValue(dummyBatch),
    };

    const listUseCase = new ListStudentSectionsUseCase(mockStudentSectionRepo);
    const enrollments = await listUseCase.execute();
    expect(enrollments).toHaveLength(1);

    const createUseCase = new CreateStudentSectionUseCase(mockStudentSectionRepo, mockBatchRepo);
    const created = await createUseCase.execute({ student_id: 10, batch_id: 1 }, 1);
    expect(created.student_id).toBe(10);

    const getUseCase = new GetStudentSectionUseCase(mockStudentSectionRepo);
    const found = await getUseCase.execute(1);
    expect(found.progress_percent).toBe(25.5);

    const updateUseCase = new UpdateStudentSectionUseCase(mockStudentSectionRepo);
    const updated = await updateUseCase.execute(1, { progress_percent: 50 }, 1);
    expect(updated.id).toBe(1);

    const deleteUseCase = new DeleteStudentSectionUseCase(mockStudentSectionRepo);
    const deleteRes = await deleteUseCase.execute(1);
    expect(deleteRes.message).toBe('Enrollment removed successfully');

    const myBatchesUseCase = new GetStudentMyBatchesUseCase(mockStudentSectionRepo);
    const myBatches = await myBatchesUseCase.execute(10);
    expect(myBatches).toHaveLength(1);
    expect(myBatches[0]?.batch_name).toBe('Batch Alpha 2026');

    mockStudentSectionRepo.findByStudentAndBatch = vi.fn().mockResolvedValue(dummyStudentSection);
    const batchModulesUseCase = new GetStudentBatchModulesUseCase(mockStudentSectionRepo);
    const modules = await batchModulesUseCase.execute(10, 1);
    expect(modules).toHaveLength(1);
    expect(modules[0]?.module_name).toBe('React Fundamentals');
  });

  it('Extension Use Cases: create, list, and update', async () => {
    const mockExtensionRepo: IProgramExtensionRepository = {
      findMany: vi.fn().mockResolvedValue([dummyExtension]),
      findById: vi.fn().mockResolvedValue(dummyExtension),
      create: vi.fn().mockResolvedValue(dummyExtension),
      update: vi.fn().mockResolvedValue(new ProgramExtension({
        ...dummyExtension['props'],
        status: 'Approved',
      })),
    };

    const mockStudentSectionRepo: IStudentSectionRepository = {
      findMany: vi.fn().mockResolvedValue([dummyStudentSection]),
      findById: vi.fn().mockResolvedValue(dummyStudentSection),
      findByStudentAndBatch: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue(dummyStudentSection),
      update: vi.fn().mockResolvedValue(dummyStudentSection),
      delete: vi.fn().mockResolvedValue(true),
      findModules: vi.fn().mockResolvedValue([]),
      findByStudentId: vi.fn().mockResolvedValue([]),
    };

    const listUseCase = new ListExtensionsUseCase(mockExtensionRepo);
    const list = await listUseCase.execute();
    expect(list).toHaveLength(1);

    const createUseCase = new CreateExtensionUseCase(mockExtensionRepo, mockStudentSectionRepo);
    const created = await createUseCase.execute({
      student_section_id: 1,
      reason: 'Medical Leave for 1 month',
      extension_months: 1,
    }, 1);
    expect(created.status).toBe('Pending');

    const updateUseCase = new UpdateExtensionUseCase(mockExtensionRepo, mockStudentSectionRepo);
    const updated = await updateUseCase.execute(1, { status: 'Approved' }, 1);
    expect(updated.status).toBe('Approved');
  });

  it('BatchAccessPolicy enforces RBAC permissions and scoping across roles', async () => {
    const policy = new BatchAccessPolicy(new GetRolePermissionsUseCase());

    await expect(policy.authorize({ id: 1, type: 'student' }, 'view')).rejects.toBeInstanceOf(ForbiddenError);
    await expect(policy.authorize({ id: 2, type: 'institution_user', role: 'Admin' }, 'assign')).resolves.toEqual({ type: 'all' });
    await expect(policy.authorize({ id: 3, type: 'institution_user', role: 'Team Lead' }, 'assign')).resolves.toEqual({ type: 'all' });
    await expect(policy.authorize({ id: 3, type: 'institution_user', role: 'Team Lead' }, 'delete')).rejects.toBeInstanceOf(ForbiddenError);
    await expect(policy.authorize({ id: 4, type: 'institution_user', role: 'Tutor' }, 'assign')).rejects.toBeInstanceOf(ForbiddenError);
    await expect(policy.authorize({ id: 4, type: 'institution_user', role: 'Tutor' }, 'view')).resolves.toEqual({
      type: 'assigned',
      staffId: 4,
      assignment: 'tutor',
    });
    await expect(policy.authorize({ id: 5, type: 'institution_user', role: 'Quality Analyst' }, 'view')).resolves.toEqual({
      type: 'assigned',
      staffId: 5,
      assignment: 'qualityAnalyst',
    });
    await expect(policy.authorize({ id: 6, type: 'institution_user', role: 'Placement Officer' }, 'view')).resolves.toEqual({
      type: 'assigned',
      staffId: 6,
      assignment: 'placementOfficer',
    });
    await expect(policy.authorize({ id: 7, type: 'institution_user', role: 'Sales Analyst' }, 'view')).resolves.toEqual({
      type: 'studentCreator',
      staffId: 7,
    });
  });

  it('AssignStudentToBatchUseCase orchestrates authorization, persistence, demo check, and notifier isolation', async () => {
    const policy = new BatchAccessPolicy(new GetRolePermissionsUseCase());
    const assignResult: AssignStudentToBatchResult = {
      enrollment: {
        id: 51,
        studentId: 7,
        sectionId: 9,
        batchId: 10,
        expectedStartDate: new Date('2026-12-01'),
        expectedEndDate: new Date('2027-03-01'),
        actualStartDate: null,
        actualEndDate: null,
        status: 'Active',
        progressPercent: 0,
        selfPlaced: null,
        createdBy: 14,
        updatedBy: 14,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      onboarding: {
        studentSectionId: 51,
        status: 'Active',
        isDemoSection: false,
        expectedStartDate: new Date('2026-12-01'),
        expectedEndDate: new Date('2027-03-01'),
        createdAt: new Date(),
        student: {
          id: 7,
          firstName: 'Ari',
          lastName: 'Rao',
          email: 'ari@example.com',
          mobileNo: '9876543210',
          dateOfBirth: null,
          qualification: null,
          address: null,
        },
        section: {
          id: 9,
          name: 'Web basics',
          code: 'BASICS',
          duration: '6',
          durationInMonths: 6,
        },
        batch: {
          id: 10,
          name: 'December',
          startDate: new Date('2026-12-01'),
          tutor: null,
          qualityAnalyst: null,
          placementOfficer: null,
        },
      },
    };

    const repo: IBatchEnrollmentRepository = {
      assignToBatch: vi.fn().mockResolvedValue(assignResult),
      removeFromBatch: vi.fn().mockResolvedValue(true),
      listStudentsBySection: vi.fn().mockResolvedValue([]),
      updateExpectedEndDate: vi.fn().mockResolvedValue({ studentSectionId: 51, expectedEndDate: new Date('2027-04-01') }),
      findStudentMentors: vi.fn().mockResolvedValue([]),
      markSelfPlaced: vi.fn().mockResolvedValue({ studentId: 7, selfPlaced: 'yes', updatedCount: 1 }),
    };
    const notifier: IEnrollmentOnboardingNotifier = {
      notifyAssigned: vi.fn().mockResolvedValue(undefined),
    };
    const onError = vi.fn();

    const useCase = new AssignStudentToBatchUseCase(repo, policy, notifier, onError);

    await expect(
      useCase.execute({ id: 4, type: 'institution_user', role: 'Tutor' }, {
        student_id: 7,
        section_id: 9,
        batch_id: 10,
        expected_start_date: '2026-12-01',
        expected_end_date: '2027-03-01',
        status: 'Active',
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(repo.assignToBatch).not.toHaveBeenCalled();

    const enrolled = await useCase.execute({ id: 14, type: 'institution_user', role: 'Admin' }, {
      student_id: 7,
      section_id: 9,
      batch_id: 10,
      expected_start_date: '2026-12-01',
      expected_end_date: '2027-03-01',
      status: 'Active',
    });
    expect(enrolled.id).toBe(51);
    expect(notifier.notifyAssigned).toHaveBeenCalledTimes(1);
    expect(onError).not.toHaveBeenCalled();

    repo.assignToBatch = vi.fn().mockResolvedValue({
      ...assignResult,
      onboarding: { ...assignResult.onboarding, isDemoSection: true },
    });
    await useCase.execute({ id: 14, type: 'institution_user', role: 'Team Lead' }, {
      student_id: 7,
      section_id: 9,
      batch_id: 10,
      expected_start_date: null,
      expected_end_date: null,
      status: 'Inactive',
    });
    expect(notifier.notifyAssigned).toHaveBeenCalledTimes(1);

    repo.assignToBatch = vi.fn().mockResolvedValue(assignResult);
    notifier.notifyAssigned = vi.fn().mockRejectedValue(new Error('SMTP down'));
    const safeEnrolled = await useCase.execute({ id: 14, type: 'institution_user', role: 'Admin' }, {
      student_id: 7,
      section_id: 9,
      batch_id: 10,
      status: 'Active',
    });
    expect(safeEnrolled.id).toBe(51);
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it('RemoveStudentFromBatchUseCase and companion use cases enforce policy and map outcomes', async () => {
    const policy = new BatchAccessPolicy(new GetRolePermissionsUseCase());
    const repo: IBatchEnrollmentRepository = {
      assignToBatch: vi.fn(),
      removeFromBatch: vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false),
      listStudentsBySection: vi.fn().mockResolvedValue([]),
      updateExpectedEndDate: vi.fn().mockResolvedValue({ studentSectionId: 51, expectedEndDate: new Date('2027-05-01') }),
      findStudentMentors: vi.fn().mockResolvedValue([]),
      markSelfPlaced: vi.fn().mockResolvedValue({ studentId: 7, selfPlaced: 'yes', updatedCount: 2 }),
    };

    const removeUseCase = new RemoveStudentFromBatchUseCase(repo, policy);
    await expect(removeUseCase.execute({ id: 4, type: 'institution_user', role: 'Sales Analyst' }, 10, 7)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(removeUseCase.execute({ id: 14, type: 'institution_user', role: 'Admin' }, 10, 7)).resolves.toBeUndefined();
    await expect(removeUseCase.execute({ id: 14, type: 'institution_user', role: 'Team Lead' }, 10, 7)).rejects.toBeInstanceOf(NotFoundError);

    const companions = new BatchEnrollmentCompanionUseCases(repo, policy);
    await companions.listStudentsBySection({ id: 4, type: 'institution_user', role: 'Tutor' }, 9);
    expect(repo.listStudentsBySection).toHaveBeenCalledWith(9, { type: 'assigned', staffId: 4, assignment: 'tutor' });

    await expect(companions.getStudentMentors({ id: 7, type: 'student' }, 8)).rejects.toBeInstanceOf(ForbiddenError);
    await companions.getStudentMentors({ id: 7, type: 'student' }, 7);
    expect(repo.findStudentMentors).toHaveBeenCalledWith(7, null);

    await companions.getStudentMentors({ id: 14, type: 'institution_user', role: 'Admin' }, 7);
    expect(repo.findStudentMentors).toHaveBeenCalledWith(7, { type: 'all' });

    await companions.markSelfPlaced({ id: 14, type: 'institution_user', role: 'Team Lead' }, { student_id: 7, self_placed: 'yes' });
    expect(repo.markSelfPlaced).toHaveBeenCalledWith(7, 'yes', 14, undefined);
  });
});

