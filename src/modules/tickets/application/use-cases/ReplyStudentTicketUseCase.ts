import { AppError } from '../../../../shared/errors/AppError';
import { ForbiddenError } from '../../../../shared/errors/ForbiddenError';
import { NotFoundError } from '../../../../shared/errors/NotFoundError';
import {
  IStudentTicketRepository,
  StudentTicket,
} from '../../domain/repositories/IStudentTicketRepository';
import { TicketStaffActor } from './AssignStudentTicketUseCase';

const FORWARDED_STAFF_ROLES = new Set(['Tutor', 'Placement Officer', 'Quality Analyst']);

export interface ReplyStudentTicketInput {
  ticketId: number;
  repliedComment: string;
  replyAttachment1: string | null;
  replyAttachment2: string | null;
  replyAttachment3: string | null;
}

export interface ReplyStudentTicketOutput {
  ticket: StudentTicket;
  replacedAttachments: string[];
}

export class ReplyStudentTicketUseCase {
  constructor(private readonly repository: IStudentTicketRepository) {}

  async execute(
    actor: TicketStaffActor,
    input: ReplyStudentTicketInput
  ): Promise<ReplyStudentTicketOutput> {
    if (actor.type !== 'institution_user' || !actor.role) {
      throw new ForbiddenError('Institutional staff access required');
    }

    const isAdminOrLead = actor.role === 'Admin' || actor.role === 'Team Lead';
    const isForwardedRole = FORWARDED_STAFF_ROLES.has(actor.role);

    if (!isAdminOrLead && !isForwardedRole) {
      throw new ForbiddenError('You do not have permission to reply to tickets');
    }

    const existing = await this.repository.findById(input.ticketId);
    if (!existing) {
      throw new NotFoundError('Ticket not found');
    }

    if (!isAdminOrLead && (existing.forwardedTo !== actor.id || existing.status === 'Open')) {
      throw new ForbiddenError('You can only reply to tickets forwarded to you');
    }

    if (existing.status === 'Closed') {
      throw new AppError('Cannot reply to a closed ticket', 400, 'TICKET_INVALID_STATE');
    }

    const result = await this.repository.replyTicket({
      ticketId: input.ticketId,
      repliedComment: input.repliedComment,
      repliedBy: actor.id,
      repliedOn: new Date(),
      replyAttachment1: input.replyAttachment1,
      replyAttachment2: input.replyAttachment2,
      replyAttachment3: input.replyAttachment3,
    });

    if (result.status === 'not_found') {
      throw new NotFoundError('Ticket not found');
    }

    if (result.status === 'invalid_state') {
      throw new AppError('Cannot reply to a closed ticket', 400, 'TICKET_INVALID_STATE');
    }

    const retained = new Set(result.ticket.replyAttachments);
    const replacedAttachments = existing.replyAttachments.filter((path) => !retained.has(path));

    return {
      ticket: result.ticket,
      replacedAttachments,
    };
  }
}

