import { Prisma, PrismaClient } from '@prisma/client';
import { PlacementCompany } from '../../domain/entities/PlacementCompany';
import { PlacementDetail } from '../../domain/entities/PlacementDetail';
import {
  ApprovePlacementCompanyData,
  AssignStudentToCompanyData,
  CreatePlacementCompanyData,
  IPlacementCompanyRepository,
  PlacementCompanyListFilters,
  UpdatePlacementCompanyData,
  UpdatePlacementRoundData,
} from '../../domain/repositories/IPlacementCompanyRepository';
import {
  mapPlacementCompanyRow,
  mapPlacementDetailRow,
  RawTutorSummary,
} from './placementCompanyMapper';

export class PrismaPlacementCompanyRepository implements IPlacementCompanyRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async sectionExists(sectionId: number): Promise<boolean> {
    const record = await this.prisma.sections.findFirst({
      where: { id: BigInt(sectionId), status: { not: 'Deleted' } },
      select: { id: true },
    });
    return record !== null;
  }

  async studentExists(studentId: number): Promise<boolean> {
    const record = await this.prisma.students.findFirst({
      where: { id: BigInt(studentId), status: { not: 'Deleted' } },
      select: { id: true },
    });
    return record !== null;
  }

  async listCompanies(filters: PlacementCompanyListFilters): Promise<PlacementCompany[]> {
    const where: Prisma.placement_companyWhereInput = {
      status: { not: 'deleted' },
    };

    if (filters.sectionId !== undefined) {
      where.intership_program = BigInt(filters.sectionId);
    }

    if (filters.dateFrom !== undefined || filters.dateTo !== undefined) {
      const dateFilter: Prisma.DateTimeNullableFilter = {};
      if (filters.dateFrom !== undefined) {
        dateFilter.gte = filters.dateFrom;
      }
      if (filters.dateTo !== undefined) {
        dateFilter.lte = filters.dateTo;
      }
      where.date = dateFilter;
    }

    if (filters.name) {
      where.name = { contains: filters.name };
    }
    if (filters.location) {
      where.location = { contains: filters.location };
    }
    if (filters.contactPerson) {
      where.contact_person = { contains: filters.contactPerson };
    }
    if (filters.contactNumber) {
      where.contact_number = { contains: filters.contactNumber };
    }
    if (filters.createdUser) {
      const terms = filters.createdUser.trim().split(/\s+/).filter(Boolean);
      if (terms.length <= 1) {
        where.creator = {
          OR: [
            { first_name: { contains: filters.createdUser } },
            { last_name: { contains: filters.createdUser } },
          ],
        };
      } else {
        where.creator = {
          AND: terms.map((term: string) => ({
            OR: [
              { first_name: { contains: term } },
              { last_name: { contains: term } },
            ],
          })),
        };
      }
    }

    const rows = await this.prisma.placement_company.findMany({
      where,
      orderBy: { id: 'desc' },
      include: {
        creator: {
          select: { id: true, first_name: true, last_name: true },
        },
        section: {
          select: {
            id: true,
            name: true,
            program_section_batches: {
              where: { status: { not: 'Deleted' } },
              orderBy: { id: 'asc' },
              take: 1,
              select: { tutor_id: true },
            },
          },
        },
        placement_details: {
          orderBy: { id: 'asc' },
          include: {
            student: {
              select: { id: true, first_name: true, last_name: true, email: true },
            },
            creator: {
              select: { id: true, first_name: true, last_name: true },
            },
          },
        },
      },
    });

    const tutorIds = new Set<bigint>();
    for (const row of rows) {
      const tutorId = row.section?.program_section_batches[0]?.tutor_id;
      if (tutorId !== undefined && tutorId !== null) {
        tutorIds.add(tutorId);
      }
    }

    const tutorMap = new Map<string, RawTutorSummary>();
    if (tutorIds.size > 0) {
      const tutors = await this.prisma.institution_users.findMany({
        where: { id: { in: Array.from(tutorIds) } },
        select: { id: true, first_name: true, last_name: true, email: true },
      });
      for (const tutor of tutors) {
        tutorMap.set(tutor.id.toString(), tutor);
      }
    }

    return rows.map((row) => mapPlacementCompanyRow(row, tutorMap));
  }

  async findCompanyById(id: number): Promise<PlacementCompany | null> {
    const row = await this.prisma.placement_company.findUnique({
      where: { id: BigInt(id) },
      include: {
        creator: {
          select: { id: true, first_name: true, last_name: true },
        },
        section: {
          select: {
            id: true,
            name: true,
            program_section_batches: {
              where: { status: { not: 'Deleted' } },
              orderBy: { id: 'asc' },
              take: 1,
              select: { tutor_id: true },
            },
          },
        },
      },
    });

    if (!row) {
      return null;
    }

    const tutorMap = new Map<string, RawTutorSummary>();
    const tutorId = row.section?.program_section_batches[0]?.tutor_id;
    if (tutorId !== undefined && tutorId !== null) {
      const tutor = await this.prisma.institution_users.findUnique({
        where: { id: tutorId },
        select: { id: true, first_name: true, last_name: true, email: true },
      });
      if (tutor) {
        tutorMap.set(tutor.id.toString(), tutor);
      }
    }

    return mapPlacementCompanyRow(row, tutorMap);
  }

  async createCompany(data: CreatePlacementCompanyData): Promise<PlacementCompany> {
    const created = await this.prisma.placement_company.create({
      data: {
        name: data.name,
        no_of_vaccancies: data.noOfVaccancies,
        date: data.date,
        contact_person: data.contactPerson,
        contact_number: data.contactNumber,
        intership_program: data.intershipProgram !== null ? BigInt(data.intershipProgram) : null,
        email: data.email,
        location: data.location,
        salary_package: data.salaryPackage,
        job_description: data.jobDescription,
        status: data.status,
        created_by: BigInt(data.createdBy),
        updated_by: BigInt(data.updatedBy),
        auth_status: data.authStatus,
        auth_at: data.authAt,
        auth_by: data.authBy !== null ? BigInt(data.authBy) : null,
      },
      include: {
        creator: {
          select: { id: true, first_name: true, last_name: true },
        },
      },
    });

    return mapPlacementCompanyRow(created, new Map());
  }

  async updateCompany(id: number, data: UpdatePlacementCompanyData): Promise<PlacementCompany> {
    const updatePayload: Prisma.placement_companyUncheckedUpdateInput = {
      updated_by: BigInt(data.updatedBy),
    };

    if (data.name !== undefined) {
      updatePayload.name = data.name;
    }
    if (data.noOfVaccancies !== undefined) {
      updatePayload.no_of_vaccancies = data.noOfVaccancies;
    }
    if (data.date !== undefined) {
      updatePayload.date = data.date;
    }
    if (data.contactPerson !== undefined) {
      updatePayload.contact_person = data.contactPerson;
    }
    if (data.contactNumber !== undefined) {
      updatePayload.contact_number = data.contactNumber;
    }
    if (data.intershipProgram !== undefined) {
      updatePayload.intership_program =
        data.intershipProgram !== null ? BigInt(data.intershipProgram) : null;
    }
    if (data.email !== undefined) {
      updatePayload.email = data.email;
    }
    if (data.location !== undefined) {
      updatePayload.location = data.location;
    }
    if (data.salaryPackage !== undefined) {
      updatePayload.salary_package = data.salaryPackage;
    }
    if (data.jobDescription !== undefined) {
      updatePayload.job_description = data.jobDescription;
    }
    if (data.status !== undefined) {
      updatePayload.status = data.status;
    }
    if (data.authStatus !== undefined) {
      updatePayload.auth_status = data.authStatus;
    }
    if (data.authAt !== undefined) {
      updatePayload.auth_at = data.authAt;
    }
    if (data.authBy !== undefined) {
      updatePayload.auth_by = data.authBy !== null ? BigInt(data.authBy) : null;
    }

    const updated = await this.prisma.placement_company.update({
      where: { id: BigInt(id) },
      data: updatePayload,
      include: {
        creator: {
          select: { id: true, first_name: true, last_name: true },
        },
      },
    });

    return mapPlacementCompanyRow(updated, new Map());
  }

  async approveCompanyAuthStatus(
    id: number,
    data: ApprovePlacementCompanyData
  ): Promise<PlacementCompany> {
    const updated = await this.prisma.placement_company.update({
      where: { id: BigInt(id) },
      data: {
        auth_status: data.authStatus,
        auth_by: BigInt(data.authBy),
        auth_at: data.authAt,
        updated_by: BigInt(data.authBy),
      },
      include: {
        creator: {
          select: { id: true, first_name: true, last_name: true },
        },
      },
    });

    return mapPlacementCompanyRow(updated, new Map());
  }

  async softDeleteCompany(id: number, updatedBy: number): Promise<PlacementCompany> {
    const updated = await this.prisma.placement_company.update({
      where: { id: BigInt(id) },
      data: {
        status: 'deleted',
        updated_by: BigInt(updatedBy),
      },
      include: {
        creator: {
          select: { id: true, first_name: true, last_name: true },
        },
      },
    });

    return mapPlacementCompanyRow(updated, new Map());
  }

  async isStudentAssignedToCompany(companyId: number, studentId: number): Promise<boolean> {
    const existing = await this.prisma.placement_details.findFirst({
      where: {
        placement_company_id: BigInt(companyId),
        student_id: BigInt(studentId),
      },
      select: { id: true },
    });
    return existing !== null;
  }

  async assignStudent(data: AssignStudentToCompanyData): Promise<PlacementDetail> {
    const created = await this.prisma.placement_details.create({
      data: {
        placement_company_id: BigInt(data.companyId),
        student_id: BigInt(data.studentId),
        remarks: data.remarks,
        status: data.status,
        created_by: BigInt(data.createdBy),
      },
      include: {
        student: {
          select: { id: true, first_name: true, last_name: true, email: true },
        },
        creator: {
          select: { id: true, first_name: true, last_name: true },
        },
      },
    });

    return mapPlacementDetailRow(created);
  }

  async findDetailById(id: number): Promise<PlacementDetail | null> {
    const row = await this.prisma.placement_details.findUnique({
      where: { id: BigInt(id) },
      include: {
        student: {
          select: { id: true, first_name: true, last_name: true, email: true },
        },
        creator: {
          select: { id: true, first_name: true, last_name: true },
        },
      },
    });

    return row ? mapPlacementDetailRow(row) : null;
  }

  async updateDetailRoundStatus(
    id: number,
    data: UpdatePlacementRoundData
  ): Promise<PlacementDetail> {
    const updatePayload: Prisma.placement_detailsUncheckedUpdateInput = {
      updated_by: BigInt(data.updatedBy),
    };

    if (data.isHold) {
      if (data.order === 'third') {
        updatePayload.third_status = 'hold';
      } else if (data.order === 'second') {
        updatePayload.second_status = 'hold';
      } else {
        updatePayload.status = 'hold';
      }
    } else if (data.order === 'third') {
      updatePayload.third_status = data.status;
      if (data.remarks !== undefined) {
        updatePayload.third_remarks = data.remarks;
      }
      if (data.status === 'scheduled' && data.interviewDate !== undefined) {
        updatePayload.third_interview = data.interviewDate;
        updatePayload.third_created_by = BigInt(data.updatedBy);
        updatePayload.third_created_at = new Date();
      }
    } else if (data.order === 'second') {
      updatePayload.second_status = data.status;
      if (data.remarks !== undefined) {
        updatePayload.second_remarks = data.remarks;
      }
      if (data.status === 'scheduled' && data.interviewDate !== undefined) {
        updatePayload.second_interview = data.interviewDate;
        updatePayload.second_created_by = BigInt(data.updatedBy);
        updatePayload.second_created_at = new Date();
      }
    } else {
      updatePayload.status = data.status;
      if (data.remarks !== undefined) {
        updatePayload.remarks = data.remarks;
      }
      if (data.status === 'scheduled' && data.interviewDate !== undefined) {
        updatePayload.interview_date = data.interviewDate;
      }
    }

    const updated = await this.prisma.placement_details.update({
      where: { id: BigInt(id) },
      data: updatePayload,
      include: {
        student: {
          select: { id: true, first_name: true, last_name: true, email: true },
        },
        creator: {
          select: { id: true, first_name: true, last_name: true },
        },
      },
    });

    return mapPlacementDetailRow(updated);
  }

  async fetchDetailsByCompanyId(companyId: number): Promise<PlacementDetail[]> {
    const rows = await this.prisma.placement_details.findMany({
      where: { placement_company_id: BigInt(companyId) },
      orderBy: { id: 'asc' },
      include: {
        student: {
          select: { id: true, first_name: true, last_name: true, email: true },
        },
        creator: {
          select: { id: true, first_name: true, last_name: true },
        },
      },
    });

    return rows.map(mapPlacementDetailRow);
  }
}
