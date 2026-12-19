import { Prisma, PrismaClient } from '@prisma/client';
import {
  IStudentCvRepository,
  StudentCvDetailsFilter,
  StudentCvDetailsItem,
  StudentCvRecord,
  StudentCvSectionItem,
} from '../../domain/repositories/IStudentCvRepository';

function buildCvPublicUrl(appUrl: string, relativePath: string): string {
  const normalizedBase = appUrl.replace(/\/+$/, '');
  const normalizedPath = relativePath.replace(/^\/+/, '');
  return `${normalizedBase}/storage/${normalizedPath}`;
}

export class PrismaStudentCvRepository implements IStudentCvRepository {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly appUrl: string
  ) {}

  async findDetails(filter: StudentCvDetailsFilter): Promise<StudentCvDetailsItem[]> {
    const wantsNullCv = filter.cv === 'null' || filter.hasCv === false;
    const wantsPresentCv = filter.cv === 'not_null' || filter.hasCv === true;
    if (wantsNullCv && wantsPresentCv) {
      return [];
    }

    const where: Prisma.studentsWhereInput = {
      status: { not: 'Deleted' },
    };

    if (wantsNullCv) {
      where.cv_file_path = null;
    } else if (wantsPresentCv) {
      where.cv_file_path = { not: null };
    }

    if (filter.studentName && filter.studentName !== '') {
      const term = filter.studentName.trim();
      const tokens = term.split(/\s+/).filter((token) => token.length > 0);
      const nameConditions: Prisma.studentsWhereInput[] = [
        { first_name: { contains: term } },
        { last_name: { contains: term } },
      ];
      if (tokens.length > 1) {
        nameConditions.push({
          AND: tokens.map((token) => ({
            OR: [
              { first_name: { contains: token } },
              { last_name: { contains: token } },
            ],
          })),
        });
      }
      where.OR = nameConditions;
    }

    if (filter.email && filter.email !== '') {
      where.email = { contains: filter.email };
    }

    let scopedIds: bigint[] | undefined;
    if (filter.allowedStudentIds !== undefined) {
      scopedIds = filter.allowedStudentIds.map((id) => BigInt(id));
      if (scopedIds.length === 0) {
        return [];
      }
    }

    if (filter.sectionId !== undefined) {
      const matchingEnrollments = await this.prisma.student_sections.findMany({
        where: {
          status: 'Active',
          batch: { section_id: BigInt(filter.sectionId) },
        },
        select: { student_id: true },
      });
      const sectionStudentIds = Array.from(
        new Set(matchingEnrollments.map((enrollment) => enrollment.student_id))
      );

      if (scopedIds !== undefined) {
        const allowedSet = new Set(scopedIds.map((id) => id.toString()));
        scopedIds = sectionStudentIds.filter((id) => allowedSet.has(id.toString()));
      } else {
        scopedIds = sectionStudentIds;
      }

      if (scopedIds.length === 0) {
        return [];
      }
    }

    if (scopedIds !== undefined) {
      where.id = { in: scopedIds };
    }

    const students = await this.prisma.students.findMany({
      where,
      orderBy: { id: 'asc' },
      select: {
        id: true,
        first_name: true,
        last_name: true,
        email: true,
        cv_file_path: true,
      },
    });

    if (students.length === 0) {
      return [];
    }

    const studentIds = students.map((student) => student.id);
    const certificateWhere: Prisma.student_section_certificatesWhereInput =
      filter.certificateStatus && filter.certificateStatus !== ''
        ? { status: filter.certificateStatus }
        : {};

    const enrollments = await this.prisma.student_sections.findMany({
      where: {
        student_id: { in: studentIds },
        status: { not: 'deleted' },
      },
      orderBy: { id: 'asc' },
      select: {
        student_id: true,
        batch: {
          select: {
            batch_name: true,
            section: {
              select: {
                name: true,
              },
            },
          },
        },
        student_section_certificates: {
          where: certificateWhere,
          orderBy: { id: 'asc' },
          take: 1,
          select: {
            status: true,
          },
        },
      },
    });

    const sectionMap = new Map<string, StudentCvSectionItem[]>();
    for (const enrollment of enrollments) {
      const key = enrollment.student_id.toString();
      const list = sectionMap.get(key) ?? [];
      const firstCert = enrollment.student_section_certificates[0];
      list.push({
        batch: enrollment.batch.batch_name,
        section: enrollment.batch.section.name,
        certificate_status: firstCert ? firstCert.status : null,
      });
      sectionMap.set(key, list);
    }

    return students.map((student) => ({
      student: {
        id: Number(student.id),
        first_name: student.first_name,
        last_name: student.last_name,
        email: student.email,
      },
      sections: sectionMap.get(student.id.toString()) ?? [],
      cv_full_path: student.cv_file_path
        ? buildCvPublicUrl(this.appUrl, student.cv_file_path)
        : null,
    }));
  }

  async findStudentCvById(studentId: number): Promise<StudentCvRecord | null> {
    const record = await this.prisma.students.findFirst({
      where: {
        id: BigInt(studentId),
        status: { not: 'Deleted' },
      },
      select: {
        id: true,
        cv_file_path: true,
      },
    });

    if (!record) {
      return null;
    }

    return {
      id: Number(record.id),
      cvFilePath: record.cv_file_path,
    };
  }

  async updateCvFilePath(studentId: number, cvFilePath: string | null): Promise<void> {
    await this.prisma.students.update({
      where: { id: BigInt(studentId) },
      data: { cv_file_path: cvFilePath },
    });
  }
}

