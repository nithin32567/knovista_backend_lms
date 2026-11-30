import { Prisma, PrismaClient, student_extension_requests } from '@prisma/client';
import { logger } from '../../../../config/logger';
import { AppError } from '../../../../shared/errors/AppError';
import { assertStudentExtensionEligibility } from '../../application/use-cases/extensions/StudentExtensionAccessPolicy';
import {
  canReviewStudentExtension,
  STUDENT_EXTENSION_STATUSES,
  StudentExtensionDecision,
  StudentExtensionListItem,
  StudentExtensionRequest,
  StudentExtensionStatus,
} from '../../domain/entities/StudentExtensionRequest';
import {
  IStudentExtensionRequestRepository,
  StudentExtensionFilters,
  StudentExtensionScope,
  StudentExtensionStatusSummary,
} from '../../domain/repositories/IStudentExtensionRequestRepository';

const assignmentField = {
  tutor: 'tutor_id',
  qualityAnalyst: 'qa_id',
  placementOfficer: 'placement_officer_id',
} as const;

function toRequest(record: student_extension_requests): StudentExtensionRequest {
  return {
    id: Number(record.id),
    student_id: Number(record.student_id),
    batch_id: Number(record.batch_id),
    status: record.status,
    updated_by: record.updated_by === null ? null : Number(record.updated_by),
    created_at: record.created_at,
    updated_at: record.updated_at,
  };
}

export class PrismaStudentExtensionRequestRepository implements IStudentExtensionRequestRepository {
  constructor(private readonly prisma: PrismaClient) {}

  submit(studentId: number, batchId: number, today: Date): Promise<{ request: StudentExtensionRequest; created: boolean }> {
    const enrollmentKey = { student_id: BigInt(studentId), batch_id: BigInt(batchId) };

    return this.writeTransaction(async (tx) => {
      const enrollment = await tx.student_sections.findFirst({
        where: { ...enrollmentKey, status: { notIn: ['Deleted', 'deleted'] }, batch: { status: { notIn: ['Deleted', 'deleted'] } } },
        select: { end_date: true, batch: { select: { section: { select: { is_demo: true } } } } },
      });
      assertStudentExtensionEligibility(enrollment && {
        endDate: enrollment.end_date,
        isDemo: enrollment.batch.section.is_demo,
      }, today);

      const pending = await tx.student_extension_requests.findFirst({
        where: { ...enrollmentKey, status: 'new' },
        orderBy: { id: 'desc' },
      });
      if (pending) return { request: toRequest(pending), created: false };

      const request = await tx.student_extension_requests.create({ data: { ...enrollmentKey, status: 'new' } });
      return { request: toRequest(request), created: true };
    });
  }

  list(scope: StudentExtensionScope, filters: StudentExtensionFilters): Promise<StudentExtensionListItem[]> {
    return this.readTransaction(async (tx) => {
      const scopeWhere = await this.scopeWhere(tx, scope);
      const where: Prisma.student_extension_requestsWhereInput = { status: filters.status ?? { not: 'deleted' } };
      if (filters.student_id !== undefined) where.student_id = BigInt(filters.student_id);
      if (filters.batch_id !== undefined) where.batch_id = BigInt(filters.batch_id);

      const requests = await tx.student_extension_requests.findMany({
        where: { ...where, AND: scopeWhere },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      });
      if (requests.length === 0) return [];

      const [students, batches] = await Promise.all([
        tx.students.findMany({
          where: { id: { in: [...new Set(requests.map(({ student_id }) => student_id))] } },
          select: { id: true, first_name: true, last_name: true, email: true, mobile_no: true },
        }),
        tx.program_section_batches.findMany({
          where: { id: { in: [...new Set(requests.map(({ batch_id }) => batch_id))] } },
          select: { id: true, batch_name: true },
        }),
      ]);
      const studentsById = new Map(students.map((student) => [student.id, { ...student, id: Number(student.id) }]));
      const batchesById = new Map(batches.map((batch) => [batch.id, { id: Number(batch.id), name: batch.batch_name }]));

      return requests.map((request) => ({
        ...toRequest(request),
        student: studentsById.get(request.student_id) ?? null,
        batch: batchesById.get(request.batch_id) ?? null,
      }));
    });
  }

  review(id: number, staffId: number, scope: StudentExtensionScope, decision: StudentExtensionDecision): Promise<StudentExtensionRequest | null> {
    return this.writeTransaction(async (tx) => {
      const existing = await tx.student_extension_requests.findFirst({
        where: { id: BigInt(id), status: { not: 'deleted' }, AND: await this.scopeWhere(tx, scope) },
      });
      if (!existing) return null;
      if (existing.status === decision) return toRequest(existing);
      if (!canReviewStudentExtension(existing.status, decision)) {
        throw new AppError('This extension request cannot move to the requested status', 409, 'INVALID_EXTENSION_TRANSITION');
      }

      const reviewed = await tx.student_extension_requests.update({
        where: { id: existing.id, status: existing.status },
        data: { status: decision, updated_by: BigInt(staffId) },
      });
      return toRequest(reviewed);
    });
  }

  summarize(scope: StudentExtensionScope): Promise<StudentExtensionStatusSummary> {
    return this.readTransaction(async (tx) => {
      const scopeWhere = await this.scopeWhere(tx, scope);
      const counts = await tx.student_extension_requests.groupBy({
        by: ['status'], where: { ...scopeWhere, status: { in: [...STUDENT_EXTENSION_STATUSES] } }, _count: { _all: true },
      });
      const countsByStatus = new Map(counts.map(({ status, _count }) => [status, _count._all]));

      const getStatusSummary = async (status: StudentExtensionStatus) => {
        const count = countsByStatus.get(status) ?? 0;
        if (!count) return { count, recent: [] };
        const recent = await tx.student_extension_requests.findMany({
          where: { ...scopeWhere, status },
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
          take: 5,
        });
        return { count, recent: recent.map(toRequest) };
      };
      const [newRequests, accepted, rejected, completed] = await Promise.all([
        getStatusSummary('new'), getStatusSummary('accepted'), getStatusSummary('rejected'), getStatusSummary('completed'),
      ]);
      return { new: newRequests, accepted, rejected, completed };
    });
  }

  private async scopeWhere(tx: Prisma.TransactionClient, scope: StudentExtensionScope): Promise<Prisma.student_extension_requestsWhereInput> {
    switch (scope.type) {
      case 'all':
        return {};
      case 'student':
        return { student_id: BigInt(scope.studentId) };
      case 'batchStaff': {
        const batches = await tx.program_section_batches.findMany({
          where: { [assignmentField[scope.assignment]]: BigInt(scope.staffId) },
          select: { id: true },
        });
        return { batch_id: { in: batches.map(({ id }) => id) } };
      }
      case 'studentCreator': {
        const students = await tx.students.findMany({ where: { created_by: BigInt(scope.staffId) }, select: { id: true } });
        return { student_id: { in: students.map(({ id }) => id) } };
      }
    }
  }

  private async writeTransaction<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.prisma.$transaction(operation, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      } catch (error) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2034') throw this.storageError(error);
        if (attempt === 3) throw new AppError('The extension request changed concurrently. Please retry', 409, 'EXTENSION_WRITE_CONFLICT');
      }
    }
  }

  private async readTransaction<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(operation, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
    } catch (error) {
      throw this.storageError(error);
    }
  }

  private storageError(error: unknown): AppError {
    if (error instanceof AppError) return error;
    const code = error instanceof Prisma.PrismaClientKnownRequestError ? error.code : undefined;
    logger.error({ code }, 'Student extension database operation failed');
    if (code === 'P2021') return new AppError('Student extension requests are temporarily unavailable', 503, 'EXTENSION_STORAGE_UNAVAILABLE');
    return new AppError('Unable to process the extension request');
  }
}
