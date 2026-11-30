import { Prisma, PrismaClient, student_tickets } from '@prisma/client';
import {
  IStudentTicketRepository,
  StaffTicket,
  StaffTicketFilters,
  StaffTicketScope,
  StudentTicket,
  TicketContact,
} from '../../domain/repositories/IStudentTicketRepository';

const ticketOrder = [{ created_at: 'desc' }, { id: 'desc' }] satisfies Prisma.student_ticketsOrderByWithRelationInput[];
const contactSelect = { id: true, first_name: true, last_name: true, email: true, mobile_no: true } as const;
type ContactRecord = Prisma.institution_usersGetPayload<{ select: typeof contactSelect }>;

export class PrismaStudentTicketRepository implements IStudentTicketRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listByStudentId(studentId: number): Promise<StudentTicket[]> {
    const tickets = await this.prisma.student_tickets.findMany({
      where: { student_id: BigInt(studentId) },
      orderBy: ticketOrder,
    });

    return tickets.map(toStudentTicket);
  }

  async listForStaff(scope: StaffTicketScope, filters: StaffTicketFilters): Promise<StaffTicket[]> {
    const where: Prisma.student_ticketsWhereInput = {};
    if (filters.studentId !== undefined) where.student_id = BigInt(filters.studentId);
    if (filters.status !== undefined) where.status = filters.status;
    if (filters.forwardedTo !== undefined) where.forwarded_to = BigInt(filters.forwardedTo);
    if (scope.type === 'forwarded') {
      where.AND = { forwarded_to: BigInt(scope.staffId), status: { not: 'Open' } };
    }

    const tickets = await this.prisma.student_tickets.findMany({
      where,
      orderBy: ticketOrder,
      include: { student: { select: contactSelect } },
    });
    if (tickets.length === 0) return [];

    const enrollments = await this.prisma.student_sections.findMany({
      where: { student_id: { in: [...new Set(tickets.map((ticket) => ticket.student_id))] }, status: { not: 'deleted' } },
      orderBy: { id: 'desc' },
      distinct: ['student_id'],
      select: { student_id: true, batch: { select: { tutor_id: true } } },
    });
    const tutorsByStudent = new Map(enrollments.map(({ student_id, batch }) => [student_id, batch.tutor_id]));
    const staffIds = new Set<bigint>();
    for (const ticket of tickets) {
      const ids = [ticket.assigned_by, ticket.forwarded_to, ticket.replied_by, ticket.closed_by, tutorsByStudent.get(ticket.student_id)];
      for (const id of ids) {
        if (id != null) staffIds.add(id);
      }
    }

    const staff = staffIds.size === 0 ? [] : await this.prisma.institution_users.findMany({
      where: { id: { in: [...staffIds] } },
      select: contactSelect,
    });
    const contacts = new Map(staff.map((person) => [person.id, toContact(person)]));
    const findContact = (id: bigint | null | undefined): TicketContact | null => id == null ? null : contacts.get(id) ?? null;

    return tickets.map((ticket) => ({
      ...toStudentTicket(ticket),
      student: toContact(ticket.student),
      tutor: findContact(tutorsByStudent.get(ticket.student_id)),
      assignedByDetails: findContact(ticket.assigned_by),
      forwardedTo: toNullableNumber(ticket.forwarded_to),
      forwardedToDetails: findContact(ticket.forwarded_to),
      repliedByDetails: findContact(ticket.replied_by),
      closedBy: toNullableNumber(ticket.closed_by),
      closedByDetails: findContact(ticket.closed_by),
      closedOn: ticket.closed_on,
    }));
  }
}

function toContact(person: ContactRecord): TicketContact {
  return {
    id: Number(person.id),
    firstName: person.first_name,
    lastName: person.last_name,
    email: person.email,
    mobileNo: person.mobile_no,
  };
}

function toNullableNumber(id: bigint | null): number | null {
  return id === null ? null : Number(id);
}

function toStudentTicket(ticket: student_tickets): StudentTicket {
  return {
    id: Number(ticket.id),
    studentId: Number(ticket.student_id),
    title: ticket.title,
    description: ticket.description,
    status: ticket.status,
    attachments: [
      ticket.attachment1,
      ticket.attachment2,
      ticket.attachment3,
      ticket.attachment4,
      ticket.attachment5,
    ].filter(isAttachmentPath),
    assignedTo: ticket.assigned_to,
    assignedBy: toNullableNumber(ticket.assigned_by),
    repliedComment: ticket.replied_comment,
    repliedBy: toNullableNumber(ticket.replied_by),
    repliedOn: ticket.replied_on,
    replyAttachments: [ticket.reply_attachment1, ticket.reply_attachment2, ticket.reply_attachment3].filter(isAttachmentPath),
    createdAt: ticket.created_at,
    updatedAt: ticket.updated_at,
  };
}

function isAttachmentPath(value: string | null): value is string {
  return value !== null && value.trim().length > 0;
}
