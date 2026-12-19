import { Prisma, PrismaClient } from '@prisma/client';
import {
  CertificateType,
  StudentSectionCertificate,
} from '../../domain/entities/Certificate';
import {
  CreateCertificateRecordInput,
  ICertificateRepository,
  ListCertificatesFilter,
  UpdateGeneratedCertificateInput,
} from '../../domain/repositories/ICertificateRepository';

type CertificateWithRelationsRow = Prisma.student_section_certificatesGetPayload<{
  include: {
    certificate_type: true;
    student_section: {
      include: {
        batch: {
          include: {
            section: {
              include: {
                program: true;
              };
            };
          };
        };
      };
    };
  };
}>;

interface StudentLookupRow {
  id: bigint;
  first_name: string;
  last_name: string;
  email: string;
  mobile_no: string;
  gender: string;
  login_status: string;
}

export class PrismaCertificateRepository implements ICertificateRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listTypes(status?: string): Promise<CertificateType[]> {
    const records = await this.prisma.certificate_types.findMany({
      where: status ? { status } : { status: { not: 'deleted' } },
      orderBy: { name: 'asc' },
    });

    return records.map(
      (r) =>
        new CertificateType({
          id: Number(r.id),
          name: r.name,
          status: r.status,
          createdAt: r.created_at,
          updatedAt: r.updated_at,
        })
    );
  }

  async findTypeById(id: number): Promise<CertificateType | null> {
    const record = await this.prisma.certificate_types.findUnique({
      where: { id: BigInt(id) },
    });
    if (!record) {
      return null;
    }

    return new CertificateType({
      id: Number(record.id),
      name: record.name,
      status: record.status,
      createdAt: record.created_at,
      updatedAt: record.updated_at,
    });
  }

  async studentSectionExists(id: number): Promise<boolean> {
    const record = await this.prisma.student_sections.findUnique({
      where: { id: BigInt(id) },
      select: { id: true },
    });
    return record !== null;
  }

  async listCertificates(
    filter: ListCertificatesFilter
  ): Promise<{ items: StudentSectionCertificate[]; total: number }> {
    let matchingStudentIds: bigint[] | undefined;

    if (filter.keyword !== undefined || filter.loginStatus !== undefined) {
      const studentWhere: Prisma.studentsWhereInput = {
        ...(filter.studentId !== undefined ? { id: BigInt(filter.studentId) } : {}),
        ...(filter.loginStatus !== undefined
          ? { login_status: filter.loginStatus ? 'active' : 'inactive' }
          : {}),
        ...(filter.keyword !== undefined
          ? {
              OR: [
                { first_name: { contains: filter.keyword } },
                { last_name: { contains: filter.keyword } },
                { email: { contains: filter.keyword } },
                { mobile_no: { contains: filter.keyword } },
                { alternate_mobile_no: { contains: filter.keyword } },
              ],
            }
          : {}),
      };

      const matchedStudents = await this.prisma.students.findMany({
        where: studentWhere,
        select: { id: true },
      });

      if (matchedStudents.length === 0) {
        return { items: [], total: 0 };
      }

      matchingStudentIds = matchedStudents.map((s) => s.id);
    }

    const batchFilter: Prisma.program_section_batchesWhereInput = {};
    const roleName = filter.actor?.roleName.trim().toLowerCase();

    if (filter.actor && roleName === 'placement officer') {
      batchFilter.placement_officer_id = BigInt(filter.actor.userId);
    } else if (filter.actor && roleName === 'tutor') {
      batchFilter.tutor_id = BigInt(filter.actor.userId);
    }

    if (filter.batchName !== undefined) {
      batchFilter.batch_name = { contains: filter.batchName };
    }

    if (filter.programName !== undefined) {
      batchFilter.section = {
        program: {
          name: { contains: filter.programName },
        },
      };
    }

    const studentSectionFilter: Prisma.student_sectionsWhereInput = {};
    if (filter.studentSectionId === undefined) {
      if (matchingStudentIds !== undefined) {
        studentSectionFilter.student_id = { in: matchingStudentIds };
      } else if (filter.studentId !== undefined) {
        studentSectionFilter.student_id = BigInt(filter.studentId);
      }
    }

    if (Object.keys(batchFilter).length > 0) {
      studentSectionFilter.batch = batchFilter;
    }

    const where: Prisma.student_section_certificatesWhereInput = {
      ...(filter.studentSectionId !== undefined
        ? { student_section_id: BigInt(filter.studentSectionId) }
        : {}),
      ...(filter.certificateTypeId !== undefined
        ? { certificate_type_id: BigInt(filter.certificateTypeId) }
        : {}),
      status: filter.status ?? { not: 'deleted' },
      ...(Object.keys(studentSectionFilter).length > 0
        ? { student_section: studentSectionFilter }
        : {}),
    };

    const total = await this.prisma.student_section_certificates.count({ where });

    const records = await this.prisma.student_section_certificates.findMany({
      where,
      skip: (filter.page - 1) * filter.perPage,
      take: filter.perPage,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      include: {
        certificate_type: true,
        student_section: {
          include: {
            batch: {
              include: {
                section: {
                  include: {
                    program: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    const studentMap = await this.loadStudentMap(records);
    const items = records.map((record) =>
      this.mapToDomain(record, studentMap.get(Number(record.student_section.student_id)))
    );

    return { items, total };
  }

  async findByIdWithRelations(id: number): Promise<StudentSectionCertificate | null> {
    const record = await this.prisma.student_section_certificates.findUnique({
      where: { id: BigInt(id) },
      include: {
        certificate_type: true,
        student_section: {
          include: {
            batch: {
              include: {
                section: {
                  include: {
                    program: true,
                  },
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

    const studentMap = await this.loadStudentMap([record]);
    return this.mapToDomain(
      record,
      studentMap.get(Number(record.student_section.student_id))
    );
  }

  async createWithSequentialNumber(
    input: CreateCertificateRecordInput
  ): Promise<StudentSectionCertificate> {
    const created = await this.prisma.$transaction(async (tx) => {
      const certificateNumber = await this.generateNextCertificateNumber(tx, input.year);

      return tx.student_section_certificates.create({
        data: {
          student_section_id: BigInt(input.studentSectionId),
          certificate_type_id: BigInt(input.certificateTypeId),
          certificate_number: certificateNumber,
          start_date: input.startDate,
          end_date: input.endDate,
          is_placement_needed: input.isPlacementNeeded,
          status: 'pending',
          created_by: BigInt(input.createdBy),
        },
        include: {
          certificate_type: true,
          student_section: {
            include: {
              batch: {
                include: {
                  section: {
                    include: {
                      program: true,
                    },
                  },
                },
              },
            },
          },
        },
      });
    });

    const studentMap = await this.loadStudentMap([created]);
    return this.mapToDomain(
      created,
      studentMap.get(Number(created.student_section.student_id))
    );
  }

  async ensureCertificateNumber(id: number, year: number): Promise<string> {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.student_section_certificates.findUnique({
        where: { id: BigInt(id) },
        select: { certificate_number: true },
      });

      if (existing?.certificate_number && existing.certificate_number.trim() !== '') {
        return existing.certificate_number;
      }

      const certificateNumber = await this.generateNextCertificateNumber(tx, year);
      await tx.student_section_certificates.update({
        where: { id: BigInt(id) },
        data: { certificate_number: certificateNumber },
      });

      return certificateNumber;
    });
  }

  async markGenerated(
    input: UpdateGeneratedCertificateInput
  ): Promise<StudentSectionCertificate> {
    const updated = await this.prisma.student_section_certificates.update({
      where: { id: BigInt(input.id) },
      data: {
        certificate_number: input.certificateNumber,
        certificate_file_path: input.certificateFilePath,
        status: 'generated',
        updated_by: BigInt(input.updatedBy),
      },
      include: {
        certificate_type: true,
        student_section: {
          include: {
            batch: {
              include: {
                section: {
                  include: {
                    program: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    const studentMap = await this.loadStudentMap([updated]);
    return this.mapToDomain(
      updated,
      studentMap.get(Number(updated.student_section.student_id))
    );
  }

  async markEmailSent(id: number, sentAt: Date): Promise<void> {
    await this.prisma.student_section_certificates.update({
      where: { id: BigInt(id) },
      data: {
        status: 'sent',
        email_sent_at: sentAt,
      },
    });
  }

  private async generateNextCertificateNumber(
    tx: Prisma.TransactionClient,
    year: number
  ): Promise<string> {
    const prefix = `KNV/IN/${year}/`;
    const lastCert = await tx.student_section_certificates.findFirst({
      where: {
        certificate_number: {
          startsWith: prefix,
        },
      },
      orderBy: {
        certificate_number: 'desc',
      },
      select: {
        certificate_number: true,
      },
    });

    let nextNumber = 90;
    if (lastCert?.certificate_number) {
      const numericSuffix = Number.parseInt(lastCert.certificate_number.slice(-4), 10);
      if (Number.isFinite(numericSuffix)) {
        nextNumber = numericSuffix + 1;
      }
    }

    return `${prefix}${String(nextNumber).padStart(4, '0')}`;
  }

  private async loadStudentMap(
    records: CertificateWithRelationsRow[]
  ): Promise<Map<number, StudentLookupRow>> {
    const studentIds = Array.from(
      new Set(records.map((r) => r.student_section.student_id))
    );

    if (studentIds.length === 0) {
      return new Map();
    }

    const students = await this.prisma.students.findMany({
      where: { id: { in: studentIds } },
      select: {
        id: true,
        first_name: true,
        last_name: true,
        email: true,
        mobile_no: true,
        gender: true,
        login_status: true,
      },
    });

    const studentMap = new Map<number, StudentLookupRow>();
    for (const student of students) {
      studentMap.set(Number(student.id), student);
    }
    return studentMap;
  }

  private mapToDomain(
    raw: CertificateWithRelationsRow,
    student: StudentLookupRow | undefined
  ): StudentSectionCertificate {
    const batch = raw.student_section.batch;
    const section = batch.section;
    const program = section.program;
    const isOnline = student
      ? student.login_status === 'active' || student.login_status === '1'
      : false;

    return new StudentSectionCertificate({
      id: Number(raw.id),
      studentSectionId: Number(raw.student_section_id),
      certificateTypeId: Number(raw.certificate_type_id),
      certificateNumber: raw.certificate_number,
      startDate: raw.start_date,
      endDate: raw.end_date,
      isPlacementNeeded: raw.is_placement_needed,
      certificateFilePath: raw.certificate_file_path,
      emailSentAt: raw.email_sent_at,
      status: raw.status,
      createdBy: raw.created_by !== null ? Number(raw.created_by) : null,
      updatedBy: raw.updated_by !== null ? Number(raw.updated_by) : null,
      createdAt: raw.created_at,
      updatedAt: raw.updated_at,
      student: student
        ? {
            id: Number(student.id),
            firstName: student.first_name,
            lastName: student.last_name,
            email: student.email,
            mobileNo: student.mobile_no,
            gender: student.gender,
            loginStatus: isOnline,
          }
        : null,
      certificateType: {
        id: Number(raw.certificate_type.id),
        name: raw.certificate_type.name,
      },
      batch: {
        id: Number(batch.id),
        name: batch.batch_name,
        placementOfficerId:
          batch.placement_officer_id !== null ? Number(batch.placement_officer_id) : null,
        tutorId: batch.tutor_id !== null ? Number(batch.tutor_id) : null,
      },
      section: {
        id: Number(section.id),
        name: section.name,
        position: section.position,
      },
      program: {
        id: Number(program.id),
        name: program.name,
      },
    });
  }
}

