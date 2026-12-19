import { Prisma, PrismaClient } from '@prisma/client';
import {
  PlacementOfficerStudentItem,
  PlacementType,
  StudentSectionPlacement,
  StudentSectionPlacementFeedback,
} from '../../domain/entities/PlacementFeedback';
import {
  IPlacementFeedbackRepository,
  PlacementEmailContext,
  PlacementOfficerStudentFilter,
  StudentSectionDates,
} from '../../domain/repositories/IPlacementFeedbackRepository';

function formatDateOnly(value: Date | null): string | null {
  if (!value) {
    return null;
  }
  return value.toISOString().slice(0, 10);
}

function normalizeProfilePicUrl(appUrl: string, profilePic: string | null): string | null {
  if (!profilePic) {
    return null;
  }
  if (/^https?:\/\//i.test(profilePic)) {
    return profilePic;
  }
  const base = appUrl.replace(/\/+$/, '');
  const trimmed = profilePic.replace(/^\/+/, '').replace(/^public\//, '');
  if (trimmed.startsWith('storage/')) {
    return `${base}/${trimmed}`;
  }
  return `${base}/storage/${trimmed}`;
}

export class PrismaPlacementFeedbackRepository implements IPlacementFeedbackRepository {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly appUrl: string
  ) {}

  async listPlacementTypes(status?: string | undefined): Promise<PlacementType[]> {
    const where: Prisma.placement_typesWhereInput = {};
    if (status) {
      where.status = status;
    }

    const rows = await this.prisma.placement_types.findMany({
      where,
      orderBy: { id: 'asc' },
    });

    return rows.map(
      (row) =>
        new PlacementType({
          id: Number(row.id),
          name: row.name,
          sendEmail: row.send_email,
          status: row.status,
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        })
    );
  }

  async findPlacementTypeById(id: number): Promise<PlacementType | null> {
    const row = await this.prisma.placement_types.findUnique({
      where: { id: BigInt(id) },
    });
    if (!row) {
      return null;
    }
    return new PlacementType({
      id: Number(row.id),
      name: row.name,
      sendEmail: row.send_email,
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }

  async findStudentSectionForStudent(
    studentSectionId: number,
    studentId: number
  ): Promise<{ valid: boolean; studentExists: boolean; sectionExists: boolean }> {
    const [student, studentSection] = await Promise.all([
      this.prisma.students.findUnique({
        where: { id: BigInt(studentId) },
        select: { id: true },
      }),
      this.prisma.student_sections.findUnique({
        where: { id: BigInt(studentSectionId) },
        select: { id: true, student_id: true },
      }),
    ]);

    return {
      studentExists: student !== null,
      sectionExists: studentSection !== null,
      valid:
        student !== null &&
        studentSection !== null &&
        Number(studentSection.student_id) === Number(student.id),
    };
  }

  async findStudentSectionById(studentSectionId: number): Promise<StudentSectionDates | null> {
    const row = await this.prisma.student_sections.findUnique({
      where: { id: BigInt(studentSectionId) },
      select: { id: true, student_id: true, start_date: true },
    });
    if (!row) {
      return null;
    }
    return {
      id: Number(row.id),
      studentId: Number(row.student_id),
      expectedStartDate: row.start_date,
    };
  }

  async findOrCreateSectionPlacement(
    studentId: number,
    studentSectionId: number,
    placementTypeId: number,
    createdBy: number
  ): Promise<StudentSectionPlacement> {
    const existing = await this.prisma.student_section_placements.findFirst({
      where: {
        student_id: BigInt(studentId),
        student_section_id: BigInt(studentSectionId),
        placement_type_id: BigInt(placementTypeId),
      },
    });

    const record =
      existing ??
      (await this.prisma.student_section_placements.create({
        data: {
          student_id: BigInt(studentId),
          student_section_id: BigInt(studentSectionId),
          placement_type_id: BigInt(placementTypeId),
          created_by: BigInt(createdBy),
          created_at: new Date(),
        },
      }));

    return new StudentSectionPlacement({
      id: Number(record.id),
      studentId: Number(record.student_id),
      studentSectionId: Number(record.student_section_id),
      placementTypeId: Number(record.placement_type_id),
      emailSendRequired: record.email_send_required,
      emailSentAt: record.email_sent_at,
      createdBy: record.created_by !== null ? Number(record.created_by) : null,
      createdAt: record.created_at,
    });
  }

  async createFeedback(
    studentId: number,
    placementId: number,
    feedback: string | null
  ): Promise<StudentSectionPlacementFeedback> {
    const record = await this.prisma.student_section_placement_feedbacks.create({
      data: {
        student_id: BigInt(studentId),
        placement_id: BigInt(placementId),
        feedback,
        created_at: new Date(),
      },
    });

    return new StudentSectionPlacementFeedback({
      id: Number(record.id),
      studentId: Number(record.student_id),
      placementId: Number(record.placement_id),
      feedback: record.feedback,
      createdAt: record.created_at,
    });
  }

  async listPlacementsForStudentSection(
    studentSectionId: number
  ): Promise<StudentSectionPlacement[]> {
    const rows = await this.prisma.student_section_placements.findMany({
      where: { student_section_id: BigInt(studentSectionId) },
    });

    return rows.map(
      (record) =>
        new StudentSectionPlacement({
          id: Number(record.id),
          studentId: Number(record.student_id),
          studentSectionId: Number(record.student_section_id),
          placementTypeId: Number(record.placement_type_id),
          emailSendRequired: record.email_send_required,
          emailSentAt: record.email_sent_at,
          createdBy: record.created_by !== null ? Number(record.created_by) : null,
          createdAt: record.created_at,
        })
    );
  }

  async listFeedbacksForPlacementIds(
    placementIds: number[]
  ): Promise<StudentSectionPlacementFeedback[]> {
    if (placementIds.length === 0) {
      return [];
    }

    const rows = await this.prisma.student_section_placement_feedbacks.findMany({
      where: {
        placement_id: { in: placementIds.map((id) => BigInt(id)) },
      },
      orderBy: { created_at: 'desc' },
    });

    return rows.map(
      (record) =>
        new StudentSectionPlacementFeedback({
          id: Number(record.id),
          studentId: Number(record.student_id),
          placementId: Number(record.placement_id),
          feedback: record.feedback,
          createdAt: record.created_at,
        })
    );
  }

  async findFeedbackById(feedbackId: number): Promise<StudentSectionPlacementFeedback | null> {
    const record = await this.prisma.student_section_placement_feedbacks.findUnique({
      where: { id: BigInt(feedbackId) },
    });
    if (!record) {
      return null;
    }
    return new StudentSectionPlacementFeedback({
      id: Number(record.id),
      studentId: Number(record.student_id),
      placementId: Number(record.placement_id),
      feedback: record.feedback,
      createdAt: record.created_at,
    });
  }

  async deleteFeedbackById(feedbackId: number): Promise<void> {
    await this.prisma.student_section_placement_feedbacks.delete({
      where: { id: BigInt(feedbackId) },
    });
  }

  async findPlacementEmailContext(placementId: number): Promise<PlacementEmailContext | null> {
    const record = await this.prisma.student_section_placements.findUnique({
      where: { id: BigInt(placementId) },
      include: {
        student: {
          select: { id: true, first_name: true, last_name: true, email: true },
        },
        placement_type: {
          select: { id: true, name: true, send_email: true },
        },
        student_section: {
          select: {
            batch: {
              select: {
                section: {
                  select: { name: true },
                },
              },
            },
          },
        },
      },
    });

    if (!record) {
      return null;
    }

    return {
      placementId: Number(record.id),
      studentId: Number(record.student.id),
      studentFirstName: record.student.first_name,
      studentLastName: record.student.last_name,
      studentEmail: record.student.email,
      placementTypeName: record.placement_type.name,
      sendEmailEnabled: record.placement_type.send_email,
      sectionName: record.student_section.batch.section.name,
    };
  }

  async markPlacementEmailSent(placementId: number, sentAt: Date): Promise<void> {
    await this.prisma.student_section_placements.update({
      where: { id: BigInt(placementId) },
      data: { email_sent_at: sentAt },
    });
  }

  async institutionUserExists(userId: number): Promise<boolean> {
    const user = await this.prisma.institution_users.findFirst({
      where: { id: BigInt(userId), status: { not: 'Deleted' } },
      select: { id: true },
    });
    return user !== null;
  }

  async batchExists(batchId: number): Promise<boolean> {
    const batch = await this.prisma.program_section_batches.findFirst({
      where: { id: BigInt(batchId), status: { not: 'Deleted' } },
      select: { id: true },
    });
    return batch !== null;
  }

  async listPlacementOfficerStudents(
    filter: PlacementOfficerStudentFilter
  ): Promise<PlacementOfficerStudentItem[]> {
    const where: Prisma.program_section_batchesWhereInput = {
      placement_officer_id: BigInt(filter.placementOfficerId),
      status: { not: 'Deleted' },
    };

    if (filter.qualityAnalystId !== undefined) {
      where.qa_id = BigInt(filter.qualityAnalystId);
    }
    if (filter.batchId !== undefined) {
      where.id = BigInt(filter.batchId);
    }

    const batches = await this.prisma.program_section_batches.findMany({
      where,
      orderBy: { id: 'asc' },
      include: {
        section: {
          include: {
            program: true,
          },
        },
      },
    });

    const items: PlacementOfficerStudentItem[] = [];

    for (const batch of batches) {
      const enrollments = await this.prisma.student_sections.findMany({
        where: {
          batch_id: batch.id,
          status: { not: 'deleted' },
        },
        orderBy: { id: 'asc' },
        select: {
          id: true,
          start_date: true,
          end_date: true,
          status: true,
          student_id: true,
        },
      });

      const studentIds = Array.from(new Set(enrollments.map((e) => e.student_id)));
      if (studentIds.length === 0) {
        continue;
      }

      const students = await this.prisma.students.findMany({
        where: {
          id: { in: studentIds },
          status: { not: 'Deleted' },
        },
      });
      const studentMap = new Map(students.map((s) => [s.id.toString(), s]));

      for (const enrollment of enrollments) {
        const student = studentMap.get(enrollment.student_id.toString());
        if (!student) {
          continue;
        }

        items.push({
          student_id: Number(student.id),
          student_section_id: Number(enrollment.id),
          first_name: student.first_name,
          last_name: student.last_name,
          gender: student.gender,
          mobile_no: student.mobile_no,
          alternate_mobile_no: student.alternate_mobile_no,
          parent_mobile_no: student.parent_mobile_no,
          parent_name: student.parent_name,
          email: student.email,
          username: student.username,
          profile_pic: normalizeProfilePicUrl(this.appUrl, student.profile_pic),
          qualification: student.qualification,
          batch_name: batch.batch_name,
          batch_id: Number(batch.id),
          section_id: Number(batch.section_id),
          expected_start_date: formatDateOnly(enrollment.start_date),
          expected_end_date: formatDateOnly(enrollment.end_date),
          status: enrollment.status,
          section_name: batch.section.name,
          program_name: batch.section.program.name,
        });
      }
    }

    return items;
  }
}
