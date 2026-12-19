import { PrismaClient } from '@prisma/client';
import { IPlacementNotifier } from '../../application/ports/IPlacementNotifier';

export class PrismaPlacementNotifier implements IPlacementNotifier {
  constructor(private readonly prisma: PrismaClient) {}

  async notifyCompanyApprovers(_companyName: string, message: string): Promise<void> {
    const approverRoles = await this.prisma.institution_roles.findMany({
      where: {
        status: 'Active',
        name: { in: ['Admin', 'Placement Officer'] },
      },
      select: { id: true },
    });

    if (approverRoles.length === 0) {
      return;
    }

    const users = await this.prisma.institution_users.findMany({
      where: {
        status: 'Active',
        role_id: { in: approverRoles.map((r) => r.id) },
      },
      select: { id: true },
    });

    if (users.length === 0) {
      return;
    }

    await this.prisma.admin_notifications.createMany({
      data: users.map((user) => ({
        user_id: user.id,
        message,
        status: 'new',
      })),
    });
  }

  async notifyStudent(
    studentId: number,
    title: string,
    message: string,
    type: string
  ): Promise<void> {
    await this.prisma.student_notifications.create({
      data: {
        student_id: BigInt(studentId),
        title,
        message,
        status: 'new',
        type,
      },
    });
  }
}

