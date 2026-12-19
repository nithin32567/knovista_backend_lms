import { Prisma, PrismaClient } from '@prisma/client';
import { AppError } from '../../../../shared/errors/AppError';
import { studentExtensionStaffScope } from '../../../batch/application/use-cases/extensions/StudentExtensionAccessPolicy';
import { IStudentExtensionRequestRepository, StudentExtensionStatusSummary } from '../../../batch/domain/repositories/IStudentExtensionRequestRepository';
import { IDashboardRepository } from '../../domain/repositories/IDashboardRepository';
import { AdminDashboardStatsProps } from '../../domain/entities/AdminDashboardStats';

export class PrismaDashboardRepository implements IDashboardRepository {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly extensions: IStudentExtensionRequestRepository,
  ) {}

  async getAdminStats(userId: number, role?: string): Promise<AdminDashboardStatsProps> {
    const isSalesAnalyst = role === 'Sales Analyst';
    const studentWhereBase = isSalesAnalyst
      ? { created_by: BigInt(userId) }
      : {};

    let totalStudents = 0;
    let activeStudents = 0;
    let droppedStudents = 0;
    let blockedStudents = 0;
    let totalUsers = 0;
    let totalPrograms = 0;
    let totalBatches = 0;

    try {
      const counts = await Promise.all([
        this.prisma.students.count({
          where: {
            ...studentWhereBase,
            status: { not: 'Deleted' },
          },
        }),
        this.prisma.students.count({
          where: {
            ...studentWhereBase,
            status: 'Active',
          },
        }),
        this.prisma.students.count({
          where: {
            ...studentWhereBase,
            status: 'Dropped',
          },
        }),
        this.prisma.students.count({
          where: {
            ...studentWhereBase,
            status: 'Blocked',
          },
        }),
        this.prisma.institution_users.count({
          where: {
            status: { not: 'Deleted' },
          },
        }),
        this.prisma.programs.count({
          where: {
            status: { not: 'Deleted' },
          },
        }),
        this.prisma.program_section_batches.count({
          where: {
            status: { not: 'Deleted' },
          },
        }),
      ]);

      totalStudents = counts[0] ?? 0;
      activeStudents = counts[1] ?? 0;
      droppedStudents = counts[2] ?? 0;
      blockedStudents = counts[3] ?? 0;
      totalUsers = counts[4] ?? 0;
      totalPrograms = counts[5] ?? 0;
      totalBatches = counts[6] ?? 0;
    } catch {
      totalStudents = 0;
      activeStudents = 0;
      droppedStudents = 0;
      blockedStudents = 0;
      totalUsers = 0;
      totalPrograms = 0;
      totalBatches = 0;
    }

    const extensions = await this.getExtensionSummary(userId, role);
    const moduleUnlockSummary = await this.getModuleUnlockSummary(userId, role);

    return {
      total_students: totalStudents,
      total_batches: totalBatches,
      total_programs: totalPrograms,
      total_tickets: 0,
      ticket_status_counts: {
        Closed: 0,
        Open: 0,
      },
      total_users: totalUsers,
      module_unlock_requests: moduleUnlockSummary.pendingRequests,
      module_unlock_status_counts: moduleUnlockSummary.statusCounts,
      suggestions: 0,
      suggestions_by_status: {
        new: { count: 0, recent: [] },
        accepted: { count: 0, recent: [] },
        rejected: { count: 0, recent: [] },
        completed: { count: 0, recent: [] },
      },
      extension_requests: Object.values(extensions).reduce((total, status) => total + status.count, 0),
      extension_requests_by_status: extensions,
      blocked_students: blockedStudents,
      active_students: activeStudents,
      dropped_students: droppedStudents,
      student_status_counts_by_batch: [],
    };
  }

  private async getExtensionSummary(userId: number, role?: string): Promise<StudentExtensionStatusSummary> {
    const scope = studentExtensionStaffScope(userId, role);
    if (scope) {
      try {
        return await this.extensions.summarize(scope);
      } catch (error) {
        if (!(error instanceof AppError) || error.errorCode !== 'EXTENSION_STORAGE_UNAVAILABLE') throw error;
      }
    }
    return {
      new: { count: 0, recent: [] },
      accepted: { count: 0, recent: [] },
      rejected: { count: 0, recent: [] },
      completed: { count: 0, recent: [] },
    };
  }

  private batchAccessFilter(userId: number, role?: string): Prisma.program_section_batchesWhereInput | null {
    if (role === 'Admin' || role === 'Team Lead') return {};
    if (role === 'Tutor') return { tutor_id: BigInt(userId) };
    if (role === 'Quality Analyst') return { qa_id: BigInt(userId) };
    return null;
  }

  private async getModuleUnlockSummary(userId: number, role?: string) {
    const empty = {
      pendingRequests: 0,
      statusCounts: { new: 0, pending: 0, active: 0, completed: 0 },
    };
    const batchWhere = this.batchAccessFilter(userId, role);
    if (!batchWhere) return empty;

    const sectionFilter: Prisma.student_sectionsWhereInput = {
      status: { notIn: ['Deleted', 'deleted'] },
      batch: batchWhere,
    };

    try {
      const [pendingRequests, newCount, pendingCount, activeCount, completedCount] = await Promise.all([
        this.prisma.student_section_modules.count({
          where: { status: 'pending', unlock_requested: true, student_section: sectionFilter },
        }),
        this.prisma.student_section_modules.count({
          where: { status: { in: ['Locked', 'locked', 'new'] }, student_section: sectionFilter },
        }),
        this.prisma.student_section_modules.count({
          where: { status: 'pending', student_section: sectionFilter },
        }),
        this.prisma.student_section_modules.count({
          where: { status: { in: ['Unlocked', 'active'] }, student_section: sectionFilter },
        }),
        this.prisma.student_section_modules.count({
          where: { status: { in: ['Completed', 'completed'] }, student_section: sectionFilter },
        }),
      ]);

      return {
        pendingRequests,
        statusCounts: {
          new: newCount,
          pending: pendingCount,
          active: activeCount,
          completed: completedCount,
        },
      };
    } catch {
      return empty;
    }
  }
}
