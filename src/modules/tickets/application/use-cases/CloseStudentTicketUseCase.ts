import { AppError } from '../../../../shared/errors/AppError';
import { ForbiddenError } from '../../../../shared/errors/ForbiddenError';
import { NotFoundError } from '../../../../shared/errors/NotFoundError';
import { IStudentTicketRepository } from '../../domain/repositories/IStudentTicketRepository';
import { TicketStaffActor } from './AssignStudentTicketUseCase';

export interface CloseStudentTicketOutput {
  id: number;
  status: string;
  closedBy: number;
  closedOn: Date;
}

export class CloseStudentTicketUseCase {
  constructor(private readonly repository: IStudentTicketRepository) {}

  async execute(
    actor: TicketStaffActor,
    ticketId: number
  ): Promise<CloseStudentTicketOutput> {
    if (actor.type !== 'institution_user' || !actor.role || !['Admin', 'Team Lead'].includes(actor.role)) {
      throw new ForbiddenError('Only Admin or Team Lead can close tickets');
    }

    const result = await this.repository.closeTicket({
      ticketId,
      closedBy: actor.id,
      closedOn: new Date(),
    });

    if (result.status === 'not_found') {
      throw new NotFoundError('Ticket not found');
    }

    if (result.status === 'invalid_state') {
      throw new AppError('Ticket is already closed', 400, 'TICKET_INVALID_STATE');
    }

    return result.ticket;
  }
}

