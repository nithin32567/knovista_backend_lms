import { PrismaClient } from '@prisma/client';
import { IStudentReportRepository } from '../../../domain/repositories/IStudentReportRepository';
import { StudentReportHead } from '../../../domain/entities/StudentReportHead';
import {
  CANONICAL_REPORT_HEADS,
  normalizeReportHeadName,
} from '../../../domain/enums/StudentReportHeadType';
import { CreateStudentReportInput, StudentReportResponseDTO } from '../../dto/StudentReportDTO';
import { NotFoundError } from '../../../../../shared/errors/NotFoundError';
import { ForbiddenError } from '../../../../../shared/errors/ForbiddenError';
import { ValidationError } from '../../../../../shared/errors/ValidationError';
import {
  normalizeStaffRole,
  getAssignedStudentIdsForStaff,
  enforceRequestedStudentScope,
} from '../../services/WelfareAccessService';

export interface ReportActor {
  id: number;
  type: 'student' | 'institution_user';
  role?: string | undefined;
}

export class CreateStudentReportUseCase {
  constructor(
    private readonly reportRepository: IStudentReportRepository,
    private readonly prisma: PrismaClient,
  ) {}

  async execute(
    input: CreateStudentReportInput,
    actor: ReportActor,
  ): Promise<StudentReportResponseDTO> {
    if (actor.type !== 'institution_user') {
      throw new ForbiddenError('Only institutional staff can create student reports');
    }

    const normalizedRole = normalizeStaffRole(actor.role);
    const isFullAccessCreator = normalizedRole === 'Admin' || normalizedRole === 'Team Lead';
    const isBatchCreator =
      normalizedRole === 'Tutor' ||
      normalizedRole === 'Instructor' ||
      normalizedRole === 'Quality Analyst';

    if (!isFullAccessCreator && !isBatchCreator) {
      throw new ForbiddenError('You do not have permission to create student reports');
    }

    if (isBatchCreator) {
      const allowedIds = await getAssignedStudentIdsForStaff(this.prisma, actor.id, normalizedRole);
      enforceRequestedStudentScope(allowedIds, input.student_id);
    }

    const [student, head, creator] = await Promise.all([
      this.prisma.students.findUnique({
        where: { id: BigInt(input.student_id) },
        select: { id: true, first_name: true, last_name: true, email: true, mobile_no: true, status: true },
      }),
      this.resolveReportHead(input),
      this.prisma.institution_users.findUnique({
        where: { id: BigInt(actor.id) },
        select: { id: true, first_name: true, last_name: true, email: true, mobile_no: true, role: true },
      }),
    ]);

    if (!student || student.status === 'Deleted') {
      throw new NotFoundError('Student not found');
    }

    const report = await this.reportRepository.create({
      studentId: input.student_id,
      reportHeadId: head.id,
      description: input.description ?? null,
      createdBy: actor.id,
      updatedBy: actor.id,
    });

    return {
      id: report.id,
      student: {
        id: Number(student.id),
        first_name: student.first_name,
        last_name: student.last_name,
        email: student.email,
        mobile_no: student.mobile_no,
      },
      report_head: head.name,
      description: report.description,
      created_by: creator
        ? {
            id: Number(creator.id),
            first_name: creator.first_name,
            last_name: creator.last_name,
            email: creator.email,
            mobile_no: creator.mobile_no,
            role: creator.role?.name ?? null,
          }
        : null,
      created_at: report.createdAt ? report.createdAt.toISOString() : null,
    };
  }

  private async resolveReportHead(input: CreateStudentReportInput): Promise<StudentReportHead> {
    if (input.report_head_id !== undefined) {
      const head = await this.reportRepository.findHeadById(input.report_head_id);
      if (!head || head.status.toLowerCase() === 'deleted') {
        throw new NotFoundError('Student report head not found');
      }
      if (head.status.toLowerCase() === 'inactive') {
        throw new ValidationError('Student report head is inactive', {
          report_head_id: ['Selected report head is inactive'],
        });
      }
      if (input.report_head !== undefined && normalizeReportHeadName(head.name) !== input.report_head) {
        throw new ValidationError('Report head mismatch', {
          report_head: ['report_head does not match report_head_id'],
        });
      }
      return head;
    }

    await this.reportRepository.ensureDefaultHeads(CANONICAL_REPORT_HEADS);
    const resolved = await this.reportRepository.findHeadByName(input.report_head!);
    if (!resolved || resolved.status.toLowerCase() === 'deleted') {
      throw new NotFoundError('Student report head not found');
    }
    return resolved;
  }
}
