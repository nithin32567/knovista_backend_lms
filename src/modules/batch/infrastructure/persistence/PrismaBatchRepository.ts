import { PrismaClient, Prisma } from '@prisma/client';
import { AppError } from '../../../../shared/errors/AppError';
import { ValidationError } from '../../../../shared/errors/ValidationError';
import {
  BatchCatalogEntry,
  BatchCatalogFilters,
  BatchCatalogPage,
  BatchCatalogResult,
  BatchCatalogScope,
  BatchRoster,
  BatchRosterEnrollment,
  BatchStaffContact,
  CreateBatchCatalogData,
  CreateBatchData,
  IBatchCatalogRepository,
  IBatchRepository,
  UpdateBatchCatalogData,
  UpdateBatchData,
} from '../../domain/repositories/IBatchRepository';
import { ProgramSectionBatch, ProgramSectionBatchProps } from '../../domain/entities/ProgramSectionBatch';

const liveStatus = { notIn: ['Deleted', 'deleted'] };
const catalogReference = { id: true, code: true, name: true } as const;
const catalogInclude = {
  section: { select: { ...catalogReference, program: { select: catalogReference } } },
  _count: { select: { student_sections: { where: { status: liveStatus } } } },
} satisfies Prisma.program_section_batchesInclude;

type CatalogRow = Prisma.program_section_batchesGetPayload<{ include: typeof catalogInclude }>;

const mentorColumns = [
  { input: 'tutorId', name: 'tutor_id', roles: ['tutor', 'instructor'] },
  { input: 'qaId', name: 'quality_analyst_id', roles: ['quality analyst'] },
  { input: 'placementOfficerId', name: 'placement_officer_id', roles: ['placement officer'] },
] as const;

const mentorSelect = { id: true, first_name: true, last_name: true, email: true, mobile_no: true } as const;

function catalogScope(scope: BatchCatalogScope): Prisma.program_section_batchesWhereInput {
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

function catalogFilters(filters: BatchCatalogFilters): Prisma.program_section_batchesWhereInput {
  return {
    ...(filters.status !== undefined && { status: filters.status }),
    ...(filters.batchType !== undefined && { batch_type: filters.batchType }),
    ...(filters.tutorId !== undefined && { tutor_id: BigInt(filters.tutorId) }),
    ...(filters.qaId !== undefined && { qa_id: BigInt(filters.qaId) }),
    ...(filters.placementOfficerId !== undefined && { placement_officer_id: BigInt(filters.placementOfficerId) }),
    ...(filters.programId !== undefined && { section: { program_id: BigInt(filters.programId) } }),
    ...(filters.sectionId !== undefined && { section_id: BigInt(filters.sectionId) }),
    ...(filters.name !== undefined && { batch_name: { contains: filters.name.replace(/[\\%_]/g, '\\$&') } }),
    ...(filters.startDate !== undefined && { start_date: filters.startDate }),
    ...(filters.endDate !== undefined && { end_date: filters.endDate }),
  };
}

function mentorKey(id: number | null): bigint | null {
  return id === null ? null : BigInt(id);
}

function catalogReferenceRecord(reference: { id: bigint; code: string | null; name: string }) {
  return { id: Number(reference.id), code: reference.code, name: reference.name };
}

export class PrismaBatchRepository implements IBatchRepository, IBatchCatalogRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findMany(sectionId?: number | undefined, status?: string | undefined): Promise<ProgramSectionBatch[]> {
    const where: Prisma.program_section_batchesWhereInput = {};
    if (sectionId !== undefined) {
      where.section_id = BigInt(sectionId);
    }
    if (status) {
      where.status = status;
    }

    const records = await this.prisma.program_section_batches.findMany({
      where,
      orderBy: { created_at: 'desc' },
    });
    return records.map((r) => this.mapToDomain(r));
  }

  async findById(id: number): Promise<ProgramSectionBatch | null> {
    const record = await this.prisma.program_section_batches.findUnique({
      where: { id: BigInt(id) },
    });
    if (!record) return null;
    return this.mapToDomain(record);
  }

  async create(data: CreateBatchData): Promise<ProgramSectionBatch> {
    const record = await this.prisma.program_section_batches.create({
      data: {
        section: {
          connect: { id: BigInt(data.sectionId) },
        },
        batch_name: data.batchName,
        tutor_id: data.tutorId ? BigInt(data.tutorId) : null,
        qa_id: data.qaId ? BigInt(data.qaId) : null,
        placement_officer_id: data.placementOfficerId ? BigInt(data.placementOfficerId) : null,
        start_date: data.startDate ?? null,
        end_date: data.endDate ?? null,
        status: 'Active',
        created_by: BigInt(data.createdBy),
        updated_by: BigInt(data.updatedBy),
      },
    });
    return this.mapToDomain(record);
  }

  async update(id: number, data: UpdateBatchData): Promise<ProgramSectionBatch | null> {
    const existing = await this.prisma.program_section_batches.findUnique({
      where: { id: BigInt(id) },
    });
    if (!existing) return null;

    const updateData: Prisma.program_section_batchesUpdateInput = {
      updated_by: BigInt(data.updatedBy),
    };

    if (data.batchName !== undefined) {
      updateData.batch_name = data.batchName;
    }
    if (data.tutorId !== undefined) {
      updateData.tutor_id = data.tutorId ? BigInt(data.tutorId) : null;
    }
    if (data.qaId !== undefined) {
      updateData.qa_id = data.qaId ? BigInt(data.qaId) : null;
    }
    if (data.placementOfficerId !== undefined) {
      updateData.placement_officer_id = data.placementOfficerId ? BigInt(data.placementOfficerId) : null;
    }
    if (data.startDate !== undefined) {
      updateData.start_date = data.startDate;
    }
    if (data.endDate !== undefined) {
      updateData.end_date = data.endDate;
    }
    if (data.status !== undefined) {
      updateData.status = data.status;
    }

    const record = await this.prisma.program_section_batches.update({
      where: { id: BigInt(id) },
      data: updateData,
    });
    return this.mapToDomain(record);
  }

  async listCatalog(scope: BatchCatalogScope, filters: BatchCatalogFilters, page?: BatchCatalogPage): Promise<BatchCatalogResult> {
    const where: Prisma.program_section_batchesWhereInput = {
      AND: [{ status: liveStatus }, catalogScope(scope), catalogFilters(filters)],
    };
    return this.prisma.$transaction(async (tx) => {
      const batches = await tx.program_section_batches.findMany({
        where,
        orderBy: { id: 'desc' },
        include: catalogInclude,
        ...(page && { skip: (page.number - 1) * page.size, take: page.size }),
      });
      const total = page ? await tx.program_section_batches.count({ where }) : batches.length;
      return { entries: await this.catalogEntries(tx, batches), total };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  }

  async findCatalogById(id: number, scope: BatchCatalogScope): Promise<BatchCatalogEntry | null> {
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.program_section_batches.findFirst({
        where: { id: BigInt(id), status: liveStatus, ...catalogScope(scope) },
        include: catalogInclude,
      });
      if (!row) return null;
      return this.catalogEntry(tx, row);
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  }

  async createCatalog(data: CreateBatchCatalogData): Promise<BatchCatalogEntry> {
    return this.writeCatalog(async (tx) => {
      await this.validateSection(tx, data.sectionId, data.programId);
      await this.validateMentors(tx, data);
      const row = await tx.program_section_batches.create({
        data: {
          section_id: BigInt(data.sectionId),
          batch_name: data.batchName,
          batch_type: data.batchType,
          no_of_interns: data.configuredInternCount,
          tutor_id: mentorKey(data.tutorId ?? null),
          qa_id: mentorKey(data.qaId ?? null),
          placement_officer_id: mentorKey(data.placementOfficerId ?? null),
          start_date: data.startDate ?? null,
          end_date: data.endDate ?? null,
          status: data.status,
          created_by: BigInt(data.createdBy),
          updated_by: BigInt(data.updatedBy),
        },
        include: catalogInclude,
      });
      return this.catalogEntry(tx, row);
    });
  }

  async updateCatalog(
    id: number,
    scope: BatchCatalogScope,
    prepare: (current: Pick<BatchCatalogEntry, 'batch' | 'program'>) => UpdateBatchCatalogData,
  ): Promise<BatchCatalogEntry | null> {
    return this.writeCatalog(async (tx) => {
      const row = await tx.program_section_batches.findFirst({
        where: { id: BigInt(id), status: liveStatus, ...catalogScope(scope) },
        include: catalogInclude,
      });
      if (!row) return null;

      const batch = this.mapToDomain(row);
      const program = catalogReferenceRecord(row.section.program);
      const changes = prepare({ batch, program });
      const nextSection = changes.sectionId ?? batch.sectionId;
      const nextProgram = changes.programId ?? program.id;
      if (nextSection !== batch.sectionId || nextProgram !== program.id) {
        await this.validateSection(tx, nextSection, nextProgram);
      }
      if (nextSection !== batch.sectionId) {
        const linkedEnrollment = await tx.student_sections.findFirst({
          where: { batch_id: row.id },
          select: { id: true },
        });
        if (linkedEnrollment) {
          throw new AppError('A batch with enrollment history cannot change sections', 409, 'BATCH_HAS_ENROLLMENTS');
        }
      }
      await this.validateMentors(tx, {
        tutorId: changes.tutorId === (batch.tutorId ?? null) ? undefined : changes.tutorId,
        qaId: changes.qaId === (batch.qaId ?? null) ? undefined : changes.qaId,
        placementOfficerId: changes.placementOfficerId === (batch.placementOfficerId ?? null)
          ? undefined
          : changes.placementOfficerId,
      });

      const updated = await tx.program_section_batches.update({
        where: { id: row.id },
        data: {
          ...(changes.sectionId !== undefined && { section_id: BigInt(changes.sectionId) }),
          ...(changes.batchName !== undefined && { batch_name: changes.batchName }),
          ...(changes.batchType !== undefined && { batch_type: changes.batchType }),
          ...(changes.configuredInternCount !== undefined && { no_of_interns: changes.configuredInternCount }),
          ...(changes.tutorId !== undefined && { tutor_id: mentorKey(changes.tutorId) }),
          ...(changes.qaId !== undefined && { qa_id: mentorKey(changes.qaId) }),
          ...(changes.placementOfficerId !== undefined && { placement_officer_id: mentorKey(changes.placementOfficerId) }),
          ...(changes.startDate !== undefined && { start_date: changes.startDate }),
          ...(changes.endDate !== undefined && { end_date: changes.endDate }),
          ...(changes.status !== undefined && { status: changes.status }),
          updated_by: BigInt(changes.updatedBy),
        },
        include: catalogInclude,
      });
      return this.catalogEntry(tx, updated);
    });
  }

  async deleteCatalog(id: number, staffId: number): Promise<boolean> {
    const result = await this.prisma.program_section_batches.updateMany({
      where: { id: BigInt(id) },
      data: { status: 'Deleted', updated_by: BigInt(staffId) },
    });
    return result.count > 0;
  }

  async findRoster(id: number, scope: BatchCatalogScope): Promise<BatchRoster | null> {
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.program_section_batches.findFirst({
        where: { id: BigInt(id), status: liveStatus, ...catalogScope(scope) },
        include: catalogInclude,
      });
      if (!row) return null;
      const entry = await this.catalogEntry(tx, row);
      return { entry, enrollments: await this.rosterEnrollments(tx, row.id, scope) };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  }

  private async rosterEnrollments(
    tx: Prisma.TransactionClient,
    batchId: bigint,
    scope: BatchCatalogScope,
  ): Promise<BatchRosterEnrollment[]> {
    const enrollments = await tx.student_sections.findMany({
      where: { batch_id: batchId, status: liveStatus },
      select: {
        id: true,
        student_id: true,
        status: true,
        self_placed: true,
        start_date: true,
        end_date: true,
        actual_start_date: true,
        actual_end_date: true,
      },
      orderBy: { id: 'asc' },
    });
    if (enrollments.length === 0) return [];

    const students = await tx.students.findMany({
      where: {
        id: { in: [...new Set(enrollments.map(({ student_id }) => student_id))] },
        ...(scope.type === 'studentCreator' && { created_by: BigInt(scope.staffId) }),
      },
      select: {
        id: true,
        first_name: true,
        last_name: true,
        email: true,
        mobile_no: true,
        status: true,
        login_status: true,
        login_status_updated_at: true,
      },
    });
    const studentById = new Map(students.map((student) => [student.id, student]));
    const visible = scope.type === 'studentCreator'
      ? enrollments.filter(({ student_id }) => studentById.has(student_id))
      : enrollments;
    if (visible.length === 0) return [];

    const owners = new Map(visible.map(({ id, student_id }) => [id, student_id]));
    const modules = await tx.student_section_modules.findMany({
      where: { student_section_id: { in: [...owners.keys()] } },
      select: {
        student_id: true,
        student_section_id: true,
        status: true,
        student_section_module_topics: { select: { student_id: true, status: true } },
      },
    });
    const progressByEnrollment = new Map<bigint, {
      totalItems: number;
      completedItems: number;
      hasLockedModules: boolean;
    }>();
    for (const module of modules) {
      const owner = owners.get(module.student_section_id);
      if (owner === undefined || (module.student_id !== null && module.student_id !== owner)) continue;
      const progress = progressByEnrollment.get(module.student_section_id) ?? {
        totalItems: 0, completedItems: 0, hasLockedModules: false,
      };
      const status = module.status.toLowerCase();
      progress.totalItems += 1;
      if (status === 'completed') progress.completedItems += 1;
      if (status === 'locked' || status === 'new') progress.hasLockedModules = true;
      for (const topic of module.student_section_module_topics) {
        if (topic.student_id !== owner) continue;
        progress.totalItems += 1;
        if (topic.status.toLowerCase() === 'completed') progress.completedItems += 1;
      }
      progressByEnrollment.set(module.student_section_id, progress);
    }

    return visible.map((enrollment) => {
      const student = studentById.get(enrollment.student_id);
      const progress = progressByEnrollment.get(enrollment.id);
      return {
        id: Number(enrollment.id),
        student: student ? {
          id: Number(student.id),
          firstName: student.first_name,
          lastName: student.last_name,
          email: student.email,
          mobile: student.mobile_no,
          status: student.status,
          loginStatus: student.login_status,
          loginStatusUpdatedAt: student.login_status_updated_at,
        } : null,
        status: enrollment.status,
        selfPlaced: enrollment.self_placed,
        startDate: enrollment.start_date,
        endDate: enrollment.end_date,
        actualStartDate: enrollment.actual_start_date,
        actualEndDate: enrollment.actual_end_date,
        totalItems: progress?.totalItems ?? 0,
        completedItems: progress?.completedItems ?? 0,
        hasLockedModules: progress?.hasLockedModules ?? false,
      };
    });
  }

  private async catalogEntry(tx: Prisma.TransactionClient, row: CatalogRow): Promise<BatchCatalogEntry> {
    const [entry] = await this.catalogEntries(tx, [row]);
    if (!entry) throw new Error('Batch record could not be mapped');
    return entry;
  }

  private async catalogEntries(tx: Prisma.TransactionClient, rows: CatalogRow[]): Promise<BatchCatalogEntry[]> {
    const mentorIds = new Set<bigint>();
    for (const row of rows) {
      for (const id of [row.tutor_id, row.qa_id, row.placement_officer_id]) {
        if (id !== null) mentorIds.add(id);
      }
    }
    const mentors = mentorIds.size === 0 ? [] : await tx.institution_users.findMany({
      where: { id: { in: [...mentorIds] } },
      select: mentorSelect,
    });
    const contacts = new Map<bigint, BatchStaffContact>(
      mentors.map((mentor) => [mentor.id, { ...mentor, id: Number(mentor.id) }]),
    );

    return rows.map((row) => ({
      batch: this.mapToDomain(row),
      program: catalogReferenceRecord(row.section.program),
      section: catalogReferenceRecord(row.section),
      tutor: row.tutor_id === null ? null : contacts.get(row.tutor_id) ?? null,
      qualityAnalyst: row.qa_id === null ? null : contacts.get(row.qa_id) ?? null,
      placementOfficer: row.placement_officer_id === null ? null : contacts.get(row.placement_officer_id) ?? null,
      enrollmentCount: row._count.student_sections,
    }));
  }

  private async validateSection(tx: Prisma.TransactionClient, sectionId: number, programId: number): Promise<void> {
    const section = await tx.sections.findUnique({
      where: { id: BigInt(sectionId) },
      select: { status: true, program: { select: { id: true, status: true } } },
    });
    if (!section || section.status.toLowerCase() === 'deleted') {
      throw new ValidationError('Invalid section', { section_id: ['The selected section is unavailable.'] });
    }
    if (section.program.id !== BigInt(programId) || section.program.status.toLowerCase() === 'deleted') {
      throw new ValidationError('Invalid program for section', {
        program_id: ['The selected program must be available and contain the selected section.'],
      });
    }
  }

  private async validateMentors(
    tx: Prisma.TransactionClient,
    input: Pick<UpdateBatchCatalogData, 'tutorId' | 'qaId' | 'placementOfficerId'>,
  ): Promise<void> {
    const assignments = mentorColumns.flatMap((column) => {
      const id = input[column.input];
      return id == null ? [] : [{ ...column, id: BigInt(id) }];
    });
    if (assignments.length === 0) return;

    const users = await tx.institution_users.findMany({
      where: { id: { in: [...new Set(assignments.map(({ id }) => id))] }, status: 'Active' },
      select: { id: true, role: { select: { name: true, status: true } } },
    });
    const roleByUser = new Map(users.map(({ id, role }) => [id, role]));
    const errors: Record<string, string[]> = {};
    for (const { id, name, roles } of assignments) {
      const role = roleByUser.get(id);
      if (!role || role.status !== 'Active' || !roles.some((value) => value === role.name.trim().toLowerCase())) {
        errors[name] = ['Select an active staff member with the required role.'];
      }
    }
    if (Object.keys(errors).length) throw new ValidationError('Invalid batch staff assignments', errors);
  }

  private async writeCatalog<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await this.prisma.$transaction(operation, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      } catch (error) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2034') throw error;
        if (attempt >= 2) {
          throw new AppError('The batch changed during this request. Try again.', 409, 'BATCH_WRITE_CONFLICT');
        }
      }
    }
  }

  private mapToDomain(raw: {
    id: bigint;
    section_id: bigint;
    batch_name: string;
    batch_type?: string | null;
    no_of_interns?: number | null;
    tutor_id: bigint | null;
    qa_id: bigint | null;
    placement_officer_id: bigint | null;
    start_date: Date | null;
    end_date: Date | null;
    status: string;
    created_by: bigint;
    updated_by: bigint;
    created_at: Date | null;
    updated_at: Date | null;
  }): ProgramSectionBatch {
    const props: ProgramSectionBatchProps = {
      id: Number(raw.id),
      sectionId: Number(raw.section_id),
      batchName: raw.batch_name,
      batchType: raw.batch_type ?? null,
      configuredInternCount: raw.no_of_interns ?? null,
      tutorId: raw.tutor_id ? Number(raw.tutor_id) : null,
      qaId: raw.qa_id ? Number(raw.qa_id) : null,
      placementOfficerId: raw.placement_officer_id ? Number(raw.placement_officer_id) : null,
      startDate: raw.start_date,
      endDate: raw.end_date,
      status: raw.status,
      createdBy: Number(raw.created_by),
      updatedBy: Number(raw.updated_by),
      createdAt: raw.created_at,
      updatedAt: raw.updated_at,
    };
    return new ProgramSectionBatch(props);
  }
}

