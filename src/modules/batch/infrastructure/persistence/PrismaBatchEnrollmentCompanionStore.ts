import { Prisma, PrismaClient } from '@prisma/client';
import { ForbiddenError } from '../../../../shared/errors/ForbiddenError';
import { NotFoundError } from '../../../../shared/errors/NotFoundError';
import { ValidationError } from '../../../../shared/errors/ValidationError';
import { BatchCatalogScope } from '../../domain/repositories/IBatchRepository';
import {
  MarkSelfPlacedResult,
  SectionStudentItem,
  StudentMentorContact,
  StudentSectionMentorsGroup,
  UpdateExpectedEndDateResult,
} from '../../domain/repositories/IBatchEnrollmentRepository';

const liveStatus = { notIn: ['Deleted', 'deleted'] };
const staffContactSelect = {
  id: true,
  first_name: true,
  last_name: true,
  email: true,
  mobile_no: true,
  profile_pic: true,
} as const;

function batchScopeWhere(scope: BatchCatalogScope): Prisma.program_section_batchesWhereInput {
  if (scope.type !== 'assigned') return {};
  const staffId = BigInt(scope.staffId);
  switch (scope.assignment) {
    case 'tutor':
      return { tutor_id: staffId };
    case 'qualityAnalyst':
      return { qa_id: staffId };
    case 'placementOfficer':
      return { placement_officer_id: staffId };
  }
}

function matchesBatchAssignment(
  batch: { tutor_id: bigint | null; qa_id: bigint | null; placement_officer_id: bigint | null },
  scope: Extract<BatchCatalogScope, { type: 'assigned' }>,
): boolean {
  const staffId = BigInt(scope.staffId);
  switch (scope.assignment) {
    case 'tutor':
      return batch.tutor_id === staffId;
    case 'qualityAnalyst':
      return batch.qa_id === staffId;
    case 'placementOfficer':
      return batch.placement_officer_id === staffId;
  }
}

export class PrismaBatchEnrollmentCompanionStore {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly publicUrl: string,
  ) {}

  async listStudentsBySection(sectionId: number, scope: BatchCatalogScope): Promise<SectionStudentItem[]> {
    const section = await this.prisma.sections.findFirst({
      where: { id: BigInt(sectionId), status: liveStatus },
      select: { id: true },
    });
    if (!section) {
      throw new NotFoundError('Section not found');
    }

    const enrollments = await this.prisma.student_sections.findMany({
      where: {
        status: liveStatus,
        batch: {
          section_id: BigInt(sectionId),
          status: liveStatus,
          ...batchScopeWhere(scope),
        },
      },
      orderBy: { id: 'asc' },
      select: {
        id: true,
        student_id: true,
        batch_id: true,
        status: true,
        start_date: true,
        end_date: true,
        actual_start_date: true,
        actual_end_date: true,
      },
    });
    if (enrollments.length === 0) return [];

    const studentIds = [...new Set(enrollments.map((entry) => entry.student_id))];
    const students = await this.prisma.students.findMany({
      where: {
        id: { in: studentIds },
        status: liveStatus,
        ...(scope.type === 'studentCreator' && { created_by: BigInt(scope.staffId) }),
      },
      select: {
        id: true,
        first_name: true,
        last_name: true,
        email: true,
        mobile_no: true,
        profile_pic: true,
        status: true,
      },
    });
    const studentById = new Map(students.map((student) => [student.id, student]));
    const visible = enrollments.filter((entry) => studentById.has(entry.student_id));

    return visible.map((entry) => {
      const student = studentById.get(entry.student_id);
      return {
        studentSectionId: Number(entry.id),
        studentId: student ? Number(student.id) : null,
        firstName: student?.first_name ?? null,
        lastName: student?.last_name ?? null,
        email: student?.email ?? null,
        mobileNo: student?.mobile_no ?? null,
        profilePic: this.mediaUrl(student?.profile_pic ?? null),
        studentStatus: student?.status ?? null,
        batchId: Number(entry.batch_id),
        studentSectionStatus: entry.status.toLowerCase(),
        expectedStartDate: entry.start_date,
        expectedEndDate: entry.end_date,
        actualStartDate: entry.actual_start_date,
        actualEndDate: entry.actual_end_date,
      };
    });
  }

  async updateExpectedEndDate(
    studentSectionId: number,
    expectedEndDate: Date,
    actorId: number,
  ): Promise<UpdateExpectedEndDateResult> {
    const existing = await this.prisma.student_sections.findFirst({
      where: { id: BigInt(studentSectionId), status: liveStatus },
      select: { id: true, start_date: true },
    });
    if (!existing) {
      throw new NotFoundError('Student section not found');
    }
    if (existing.start_date && expectedEndDate < existing.start_date) {
      throw new ValidationError('Invalid expected end date', {
        expected_end_date: ['The expected end date must be on or after the expected start date.'],
      });
    }

    const updated = await this.prisma.student_sections.update({
      where: { id: existing.id },
      data: {
        end_date: expectedEndDate,
        updated_by: BigInt(actorId),
      },
      select: { id: true, end_date: true },
    });

    return {
      studentSectionId: Number(updated.id),
      expectedEndDate: updated.end_date,
    };
  }

  async findStudentMentors(studentId: number, scope: BatchCatalogScope | null): Promise<StudentSectionMentorsGroup[]> {
    const student = await this.prisma.students.findUnique({
      where: { id: BigInt(studentId) },
      select: { id: true, status: true, created_by: true },
    });
    if (!student || student.status.toLowerCase() === 'deleted') {
      throw new NotFoundError('Student not found');
    }
    if (scope?.type === 'studentCreator' && student.created_by !== BigInt(scope.staffId)) {
      throw new ForbiddenError('You do not have access to this student');
    }

    const enrollments = await this.prisma.student_sections.findMany({
      where: {
        student_id: student.id,
        status: liveStatus,
        batch: { status: liveStatus },
      },
      include: {
        batch: {
          select: {
            id: true,
            batch_name: true,
            section_id: true,
            tutor_id: true,
            qa_id: true,
            placement_officer_id: true,
            section: { select: { id: true, name: true, code: true } },
          },
        },
      },
      orderBy: { id: 'asc' },
    });
    if (enrollments.length === 0) {
      throw new NotFoundError('No active sections found for this student');
    }

    const visible = scope?.type === 'assigned'
      ? enrollments.filter((entry) => matchesBatchAssignment(entry.batch, scope))
      : enrollments;
    if (visible.length === 0) {
      throw new ForbiddenError('You do not have access to this student');
    }

    const mentorIds = new Set<bigint>();
    for (const entry of visible) {
      for (const id of [entry.batch.tutor_id, entry.batch.qa_id, entry.batch.placement_officer_id]) {
        if (id !== null) mentorIds.add(id);
      }
    }
    const staffRows = mentorIds.size === 0
      ? []
      : await this.prisma.institution_users.findMany({
          where: { id: { in: [...mentorIds] } },
          select: staffContactSelect,
        });
    const contactsById = new Map<bigint, StudentMentorContact>(
      staffRows.map((staff) => [staff.id, {
        id: Number(staff.id),
        firstName: staff.first_name,
        lastName: staff.last_name,
        email: staff.email,
        mobileNo: staff.mobile_no,
        profilePic: this.mediaUrl(staff.profile_pic),
      }]),
    );

    const groups = new Map<number, {
      sectionId: number;
      sectionName: string | null;
      sectionCode: string | null;
      batches: StudentSectionMentorsGroup['batches'];
      personalMentor: Map<number, StudentMentorContact>;
      qualityAnalyst: Map<number, StudentMentorContact>;
      placementOfficer: Map<number, StudentMentorContact>;
    }>();

    for (const entry of visible) {
      const sectionId = Number(entry.batch.section_id);
      const group = groups.get(sectionId) ?? {
        sectionId,
        sectionName: entry.batch.section.name,
        sectionCode: entry.batch.section.code,
        batches: [],
        personalMentor: new Map<number, StudentMentorContact>(),
        qualityAnalyst: new Map<number, StudentMentorContact>(),
        placementOfficer: new Map<number, StudentMentorContact>(),
      };

      group.batches.push({
        studentSectionId: Number(entry.id),
        batchId: Number(entry.batch.id),
        batchName: entry.batch.batch_name,
        expectedStartDate: entry.start_date,
        expectedEndDate: entry.end_date,
        actualStartDate: entry.actual_start_date,
        actualEndDate: entry.actual_end_date,
        status: entry.status.toLowerCase(),
      });

      this.addMentorIfPresent(group.personalMentor, entry.batch.tutor_id, contactsById);
      this.addMentorIfPresent(group.qualityAnalyst, entry.batch.qa_id, contactsById);
      this.addMentorIfPresent(group.placementOfficer, entry.batch.placement_officer_id, contactsById);
      groups.set(sectionId, group);
    }

    return [...groups.values()].map((group) => ({
      sectionId: group.sectionId,
      sectionName: group.sectionName,
      sectionCode: group.sectionCode,
      batches: group.batches,
      mentors: {
        personalMentor: [...group.personalMentor.values()],
        qualityAnalyst: [...group.qualityAnalyst.values()],
        placementOfficer: [...group.placementOfficer.values()],
      },
    }));
  }

  async markSelfPlaced(
    studentId: number,
    selfPlaced: 'yes' | 'no',
    actorId: number,
    studentSectionId?: number | undefined,
  ): Promise<MarkSelfPlacedResult> {
    const result = await this.prisma.student_sections.updateMany({
      where: {
        student_id: BigInt(studentId),
        status: liveStatus,
        ...(studentSectionId !== undefined && { id: BigInt(studentSectionId) }),
      },
      data: {
        self_placed: selfPlaced,
        updated_by: BigInt(actorId),
      },
    });
    if (result.count === 0) {
      throw new NotFoundError('Student section not found');
    }
    return {
      studentId,
      selfPlaced,
      updatedCount: result.count,
    };
  }

  private addMentorIfPresent(
    target: Map<number, StudentMentorContact>,
    mentorId: bigint | null,
    contactsById: Map<bigint, StudentMentorContact>,
  ): void {
    if (mentorId === null) return;
    const contact = contactsById.get(mentorId);
    if (contact) {
      target.set(contact.id, contact);
    }
  }

  private mediaUrl(path: string | null): string | null {
    if (!path) return null;
    if (/^https?:\/\//i.test(path)) return path;
    const normalized = path.replace(/^\/+/, '').replace(/^public\//, '').replace(/^uploads\//, '').replace(/^storage\//, '');
    return `${this.publicUrl.replace(/\/$/, '')}/storage/${normalized}`;
  }
}

