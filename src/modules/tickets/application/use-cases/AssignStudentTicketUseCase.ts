import { AppError } from '../../../../shared/errors/AppError';
import { ForbiddenError } from '../../../../shared/errors/ForbiddenError';
import { NotFoundError } from '../../../../shared/errors/NotFoundError';
import { ValidationError } from '../../../../shared/errors/ValidationError';
import {
  IStudentTicketRepository,
  StaffTicket,
  TicketContact,
} from '../../domain/repositories/IStudentTicketRepository';

export interface TicketStaffActor {
  id: number;
  type: 'student' | 'institution_user';
  role?: string | undefined;
}

export interface AssignStudentTicketInput {
  ticketId: number;
  forwardedTo: number;
}

export interface AssignStudentTicketOutput {
  ticket: StaffTicket;
  forwardedToDetails: TicketContact | null;
}

export class AssignStudentTicketUseCase {
  constructor(private readonly repository: IStudentTicketRepository) {}

  async execute(
    actor: TicketStaffActor,
    input: AssignStudentTicketInput
  ): Promise<AssignStudentTicketOutput> {
    if (actor.type !== 'institution_user' || !actor.role || !['Admin', 'Team Lead'].includes(actor.role)) {
      throw new ForbiddenError('Only Admin or Team Lead can assign tickets');
    }

    const targetStaff = await this.repository.findActiveStaffById(input.forwardedTo);
    if (!targetStaff) {
      throw new ValidationError('The given data was invalid.', {
        forwarded_to: ['Selected staff member was not found or is inactive.'],
      });
    }

    const result = await this.repository.assignTicket({
      ticketId: input.ticketId,
      forwardedTo: input.forwardedTo,
      assignedBy: actor.id,
    });

    if (result.status === 'not_found') {
      throw new NotFoundError('Ticket not found');
    }

    if (result.status === 'invalid_state') {
      throw new AppError('Cannot forward a closed or resolved ticket', 400, 'TICKET_INVALID_STATE');
    }

    return {
      ticket: result.ticket,
      forwardedToDetails: result.forwardedToDetails,
    };
  }
}

