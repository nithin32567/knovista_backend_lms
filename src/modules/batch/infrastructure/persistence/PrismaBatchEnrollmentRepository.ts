import { Prisma, PrismaClient } from '@prisma/client';
import { AppError } from '../../../../shared/errors/AppError';
import { NotFoundError } from '../../../../shared/errors/NotFoundError';
import { ValidationError } from '../../../../shared/errors/ValidationError';
import { BatchCatalogScope } from '../../domain/repositories/IBatchRepository';
import {
  AssignStudentToBatchCommand,
  AssignStudentToBatchResult,
  EnrollmentOnboardingContext,
  EnrollmentRecord,
  IBatchEnrollmentRepository,
  MarkSelfPlacedResult,
  OnboardingStaffContact,
  SectionStudentItem,
  StudentSectionMentorsGroup,
  UpdateExpectedEndDateResult,
} from '../../domain/repositories/IBatchEnrollmentRepository';
import { PrismaBatchEnrollmentCompanionStore } from './PrismaBatchEnrollmentCompanionStore';

const liveStatus = { notIn: ['Deleted', 'deleted'] };
const activeStatus = { in: ['Active', 'active'] };

export class PrismaBatchEnrollmentRepository implements IBatchEnrollmentRepository {
  private readonly companions: PrismaBatchEnrollmentCompanionStore;

  constructor(
    private readonly prisma: PrismaClient,
    publicUrl: string,
  ) {
    this.companions = new PrismaBatchEnrollmentCompanionStore(prisma, publicUrl);
  }

  async assignToBatch(command: AssignStudentToBatchCommand): Promise<AssignStudentToBatchResult> {
    const studentId = BigInt(command.studentId);
    const sectionId = BigInt(command.sectionId);
    const batchId = BigInt(command.batchId);
    const actorId = BigInt(command.actorId);

    return this.executeWriteTransaction(async (tx) => {
      const student = await tx.students.findUnique({
        where: { id: studentId },
        select: {
          id: true,
          first_name: true,
          last_name: true,
          email: true,
          mobile_no: true,
          date_of_birth: true,
          qualification: true,
          address: true,
          status: true,
        },
      });
      if (!student || student.status.toLowerCase() === 'deleted') {
        throw new NotFoundError('Student not found');
      }

      const batch = await tx.program_section_batches.findUnique({
        where: { id: batchId },
        include: {
          section: {
            select: {
              id: true,
              name: true,
              code: true,
              duration: true,
              duration_in_months: true,
              is_demo: true,
              status: true,
            },
          },
        },
      });
      if (!batch || batch.status.toLowerCase() === 'deleted') {
        throw new NotFoundError('Batch not found');
      }
      if (batch.section.status.toLowerCase() === 'deleted') {
        throw new NotFoundError('Section not found');
      }
      if (batch.section_id !== sectionId) {
        throw new ValidationError('Selected batch does not belong to the requested section', {
          section_id: ['The selected batch does not belong to the specified section.'],
        });
      }

      const duplicateInSection = await tx.student_sections.findFirst({
        where: {
          student_id: studentId,
          status: liveStatus,
          batch: { section_id: sectionId },
        },
        select: { id: true },
      });
      if (duplicateInSection) {
        throw new AppError('This student is already assigned to this section.', 409, 'DUPLICATE_SECTION_ASSIGNMENT');
      }

      const existingForBatch = await tx.student_sections.findUnique({
        where: {
          student_id_batch_id: {
            student_id: studentId,
            batch_id: batchId,
          },
        },
        select: { id: true, status: true },
      });

      const enrollmentRow = existingForBatch
        ? await this.reactivateEnrollment(tx, existingForBatch, command, actorId)
        : await tx.student_sections.create({
            data: {
              student_id: studentId,
              batch_id: batchId,
              start_date: command.expectedStartDate,
              end_date: command.expectedEndDate,
              status: command.status,
              progress_percent: new Prisma.Decimal(0),
              created_by: actorId,
              updated_by: actorId,
            },
          });

      await this.initializeCurriculumSnapshot(tx, enrollmentRow.id, studentId, sectionId, actorId);

      const mentors = await this.loadOnboardingMentors(tx, batch);
      const enrollment: EnrollmentRecord = {
        id: Number(enrollmentRow.id),
        studentId: Number(enrollmentRow.student_id),
        sectionId: Number(batch.section_id),
        batchId: Number(enrollmentRow.batch_id),
        expectedStartDate: enrollmentRow.start_date,
        expectedEndDate: enrollmentRow.end_date,
        actualStartDate: enrollmentRow.actual_start_date,
        actualEndDate: enrollmentRow.actual_end_date,
        status: enrollmentRow.status,
        progressPercent: Number(enrollmentRow.progress_percent),
        selfPlaced: enrollmentRow.self_placed,
        createdBy: Number(enrollmentRow.created_by),
        updatedBy: Number(enrollmentRow.updated_by),
        createdAt: enrollmentRow.created_at,
        updatedAt: enrollmentRow.updated_at,
      };

      const onboarding: EnrollmentOnboardingContext = {
        studentSectionId: enrollment.id,
        status: enrollment.status,
        isDemoSection: batch.section.is_demo,
        expectedStartDate: enrollment.expectedStartDate,
        expectedEndDate: enrollment.expectedEndDate,
        createdAt: enrollment.createdAt,
        student: {
          id: Number(student.id),
          firstName: student.first_name,
          lastName: student.last_name,
          email: student.email,
          mobileNo: student.mobile_no,
          dateOfBirth: student.date_of_birth,
          qualification: student.qualification,
          address: student.address,
        },
        section: {
          id: Number(batch.section.id),
          name: batch.section.name,
          code: batch.section.code,
          duration: batch.section.duration,
          durationInMonths: batch.section.duration_in_months,
        },
        batch: {
          id: Number(batch.id),
          name: batch.batch_name,
          startDate: batch.start_date,
          tutor: mentors.tutor,
          qualityAnalyst: mentors.qualityAnalyst,
          placementOfficer: mentors.placementOfficer,
        },
      };

      return { enrollment, onboarding };
    });
  }

  async removeFromBatch(batchId: number, studentId: number, actorId: number): Promise<boolean> {
    return this.executeWriteTransaction(async (tx) => {
      const enrollments = await tx.student_sections.findMany({
        where: {
          student_id: BigInt(studentId),
          batch_id: BigInt(batchId),
          status: liveStatus,
        },
        select: { id: true },
      });
      if (enrollments.length === 0) return false;

      const enrollmentIds = enrollments.map((entry) => entry.id);
      await this.clearEnrollmentProgressByIds(tx, enrollmentIds);
      await tx.student_sections.updateMany({
        where: { id: { in: enrollmentIds } },
        data: {
          status: 'deleted',
          updated_by: BigInt(actorId),
        },
      });
      return true;
    });
  }

  listStudentsBySection(sectionId: number, scope: BatchCatalogScope): Promise<SectionStudentItem[]> {
    return this.companions.listStudentsBySection(sectionId, scope);
  }

  updateExpectedEndDate(
    studentSectionId: number,
    expectedEndDate: Date,
    actorId: number,
  ): Promise<UpdateExpectedEndDateResult> {
    return this.companions.updateExpectedEndDate(studentSectionId, expectedEndDate, actorId);
  }

  findStudentMentors(studentId: number, scope: BatchCatalogScope | null): Promise<StudentSectionMentorsGroup[]> {
    return this.companions.findStudentMentors(studentId, scope);
  }

  markSelfPlaced(
    studentId: number,
    selfPlaced: 'yes' | 'no',
    actorId: number,
    studentSectionId?: number | undefined,
  ): Promise<MarkSelfPlacedResult> {
    return this.companions.markSelfPlaced(studentId, selfPlaced, actorId, studentSectionId);
  }

  private async reactivateEnrollment(
    tx: Prisma.TransactionClient,
    existing: { id: bigint; status: string },
    command: AssignStudentToBatchCommand,
    actorId: bigint,
  ) {
    if (existing.status.toLowerCase() !== 'deleted') {
      throw new AppError('This student is already assigned to this section.', 409, 'DUPLICATE_SECTION_ASSIGNMENT');
    }
    await this.clearEnrollmentProgressByIds(tx, [existing.id]);
    return tx.student_sections.update({
      where: { id: existing.id },
      data: {
        start_date: command.expectedStartDate,
        end_date: command.expectedEndDate,
        actual_start_date: null,
        actual_end_date: null,
        status: command.status,
        progress_percent: new Prisma.Decimal(0),
        self_placed: null,
        created_by: actorId,
        updated_by: actorId,
      },
    });
  }

  private async clearEnrollmentProgressByIds(tx: Prisma.TransactionClient, enrollmentIds: bigint[]): Promise<void> {
    const modules = await tx.student_section_modules.findMany({
      where: { student_section_id: { in: enrollmentIds } },
      select: { id: true },
    });
    if (modules.length === 0) return;

    const moduleIds = modules.map((entry) => entry.id);
    const topics = await tx.student_section_module_topics.findMany({
      where: { student_section_module_id: { in: moduleIds } },
      select: { id: true },
    });
    if (topics.length > 0) {
      await tx.student_topic_assessment_answers.deleteMany({
        where: { student_topic_id: { in: topics.map((topic) => topic.id) } },
      });
      await tx.student_section_module_topics.deleteMany({
        where: { student_section_module_id: { in: moduleIds } },
      });
    }
    await tx.student_section_modules.deleteMany({
      where: { student_section_id: { in: enrollmentIds } },
    });
  }

  private async initializeCurriculumSnapshot(
    tx: Prisma.TransactionClient,
    studentSectionId: bigint,
    studentId: bigint,
    sectionId: bigint,
    actorId: bigint,
  ): Promise<void> {
    const modules = await tx.modules.findMany({
      where: { section_id: sectionId, status: activeStatus },
      orderBy: [{ order: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        topics: {
          where: { status: activeStatus },
          orderBy: [{ priority: 'asc' }, { order: 'asc' }, { id: 'asc' }],
          select: { id: true },
        },
      },
    });

    for (const [index, module] of modules.entries()) {
      const unlocked = index === 0;
      const studentModule = await tx.student_section_modules.create({
        data: {
          student_id: studentId,
          student_section_id: studentSectionId,
          module_id: module.id,
          status: unlocked ? 'Unlocked' : 'Locked',
          unlock_requested: false,
        },
      });
      if (module.topics.length === 0) continue;
      await tx.student_section_module_topics.createMany({
        data: module.topics.map((topic) => ({
          student_id: studentId,
          student_section_module_id: studentModule.id,
          topic_id: topic.id,
          status: unlocked ? 'active' : 'new',
          created_by: actorId,
        })),
      });
    }
  }

  private async loadOnboardingMentors(
    tx: Prisma.TransactionClient,
    batch: { tutor_id: bigint | null; qa_id: bigint | null; placement_officer_id: bigint | null },
  ): Promise<{
    tutor: OnboardingStaffContact | null;
    qualityAnalyst: OnboardingStaffContact | null;
    placementOfficer: OnboardingStaffContact | null;
  }> {
    const ids = [batch.tutor_id, batch.qa_id, batch.placement_officer_id].filter((id): id is bigint => id !== null);
    const staff = ids.length === 0
      ? []
      : await tx.institution_users.findMany({
          where: { id: { in: [...new Set(ids)] } },
          select: { id: true, first_name: true, last_name: true, email: true },
        });
    const contacts = new Map<bigint, OnboardingStaffContact>(
      staff.map((user) => [user.id, {
        id: Number(user.id),
        firstName: user.first_name,
        lastName: user.last_name,
        email: user.email,
      }]),
    );
    return {
      tutor: batch.tutor_id === null ? null : contacts.get(batch.tutor_id) ?? null,
      qualityAnalyst: batch.qa_id === null ? null : contacts.get(batch.qa_id) ?? null,
      placementOfficer: batch.placement_officer_id === null ? null : contacts.get(batch.placement_officer_id) ?? null,
    };
  }

  private async executeWriteTransaction<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await this.prisma.$transaction(operation, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError) {
          if (error.code === 'P2002') {
            throw new AppError('This student is already assigned to this section.', 409, 'DUPLICATE_SECTION_ASSIGNMENT');
          }
          if (error.code === 'P2034' && attempt < 2) {
            continue;
          }
          if (error.code === 'P2034') {
            throw new AppError('The enrollment changed during this request. Try again.', 409, 'ENROLLMENT_WRITE_CONFLICT');
          }
        }
        throw error;
      }
    }
  }
}
