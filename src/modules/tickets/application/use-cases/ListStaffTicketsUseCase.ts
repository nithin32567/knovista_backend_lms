import { ForbiddenError } from '../../../../shared/errors/ForbiddenError';
import { IStudentTicketRepository, StaffTicket, StaffTicketFilters } from '../../domain/repositories/IStudentTicketRepository';

export class ListStaffTicketsUseCase {
  constructor(private readonly repository: IStudentTicketRepository) {}

  async execute(staff: { id: number; role?: string }, filters: StaffTicketFilters): Promise<StaffTicket[]> {
    switch (staff.role) {
      case 'Admin':
      case 'Team Lead':
        return this.repository.listForStaff({ type: 'all' }, filters);
      case 'Tutor':
      case 'Placement Officer':
      case 'Quality Analyst':
        return this.repository.listForStaff({ type: 'forwarded', staffId: staff.id }, filters);
      default:
        throw new ForbiddenError('You do not have access to the ticket list');
    }
  }
}
