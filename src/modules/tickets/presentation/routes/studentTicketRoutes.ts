import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../../../config/database';
import { env } from '../../../../config/env';
import { UnauthorizedError } from '../../../../shared/errors/UnauthorizedError';
import { authenticate } from '../../../../shared/middleware/authenticate';
import { sendSuccess } from '../../../../shared/utils/response';
import { ListStaffTicketsUseCase } from '../../application/use-cases/ListStaffTicketsUseCase';
import { ListStudentTicketsUseCase } from '../../application/use-cases/ListStudentTicketsUseCase';
import { StaffTicket, StudentTicket, TicketContact } from '../../domain/repositories/IStudentTicketRepository';
import { PrismaStudentTicketRepository } from '../../infrastructure/persistence/PrismaStudentTicketRepository';

const positiveId = z.string().regex(/^[0-9]+$/).pipe(z.coerce.number().int().positive().safe());
const ListStudentTicketsQuery = z.object({
  student_id: positiveId.optional(),
});
const ListStaffTicketsQuery = ListStudentTicketsQuery.extend({
  status: z.string().trim().min(1).max(255).optional(),
  forwarded_to: positiveId.optional(),
});

export function createStudentTicketRouter(): Router {
  const router = Router();
  const repository = new PrismaStudentTicketRepository(prisma);
  const listStudentTickets = new ListStudentTicketsUseCase(repository);
  const listStaffTickets = new ListStaffTicketsUseCase(repository);

  router.get('/student/tickets/list', authenticate('any'), async (req, res, next): Promise<void> => {
    try {
      const user = req.user;
      if (!user) throw new UnauthorizedError('Authentication required');

      if (user.type === 'student') {
        const query = ListStudentTicketsQuery.parse(req.query);
        const tickets = await listStudentTickets.execute(user.id, query.student_id);
        sendSuccess(res, tickets.map(toStudentTicketResponse));
        return;
      }

      const query = ListStaffTicketsQuery.parse(req.query);
      const tickets = await listStaffTickets.execute(user, {
        studentId: query.student_id,
        status: query.status,
        forwardedTo: query.forwarded_to,
      });
      sendSuccess(res, tickets.map(toStaffTicketResponse));
    } catch (error) {
      next(error);
    }
  });

  return router;
}

function toStudentTicketResponse(ticket: StudentTicket) {
  return {
    id: ticket.id,
    student_id: ticket.studentId,
    title: ticket.title,
    description: ticket.description,
    attachments: toAttachmentUrls(ticket.attachments, 'attachments'),
    assigned_to: ticket.assignedTo,
    assigned_by: ticket.assignedBy,
    status: ticket.status,
    replied_comment: ticket.repliedComment,
    replied_by: ticket.repliedBy,
    replied_on: ticket.repliedOn?.toISOString() ?? null,
    reply_attachments: toAttachmentUrls(ticket.replyAttachments, 'reply_attachments'),
    created_at: ticket.createdAt?.toISOString() ?? null,
    updated_at: ticket.updatedAt?.toISOString() ?? null,
  };
}

function toStaffTicketResponse(ticket: StaffTicket) {
  return {
    ...toStudentTicketResponse(ticket),
    student: toContactResponse(ticket.student),
    tutor: toContactResponse(ticket.tutor),
    assigned_by_details: toContactResponse(ticket.assignedByDetails),
    forwarded_to: ticket.forwardedTo,
    forwarded_to_details: toContactResponse(ticket.forwardedToDetails),
    replied_by_details: toContactResponse(ticket.repliedByDetails),
    closed_by: ticket.closedBy,
    closed_by_details: toContactResponse(ticket.closedByDetails),
    closed_on: ticket.closedOn?.toISOString() ?? null,
  };
}

function toContactResponse(contact: TicketContact | null) {
  if (!contact) return null;
  return {
    id: contact.id,
    first_name: contact.firstName,
    last_name: contact.lastName,
    email: contact.email,
    mobile_no: contact.mobileNo,
  };
}

function toAttachmentUrls(paths: string[], directory: 'attachments' | 'reply_attachments'): string[] {
  const prefix = `student_tickets/${directory}/`;
  const base = env.APP_URL.replace(/\/$/, '');
  return paths.flatMap((value) => {
    const path = value.replace(/^public\//, '');
    if (!path.startsWith(prefix)) return [];
    const name = path.slice(prefix.length);
    if (!name || name === '.' || name === '..' || /[\/\\]/.test(name)) return [];
    return [`${base}/storage/${prefix}${encodeURIComponent(name)}`];
  });
}
