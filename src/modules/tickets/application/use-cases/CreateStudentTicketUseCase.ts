import { ForbiddenError } from '../../../../shared/errors/ForbiddenError';
import {
  IStudentTicketRepository,
  StudentTicket,
} from '../../domain/repositories/IStudentTicketRepository';

export interface CreateStudentTicketInput {
  studentId?: number | undefined;
  title: string;
  description: string;
  attachments: string[];
}

export class CreateStudentTicketUseCase {
  constructor(private readonly repository: IStudentTicketRepository) {}

  async execute(
    authenticatedStudentId: number,
    input: CreateStudentTicketInput
  ): Promise<StudentTicket> {
    if (input.studentId !== undefined && input.studentId !== authenticatedStudentId) {
      throw new ForbiddenError('Cannot create a ticket for another student');
    }

    return this.repository.createTicket({
      studentId: authenticatedStudentId,
      title: input.title,
      description: input.description,
      attachment1: input.attachments[0] ?? null,
      attachment2: input.attachments[1] ?? null,
      attachment3: input.attachments[2] ?? null,
      attachment4: input.attachments[3] ?? null,
      attachment5: input.attachments[4] ?? null,
    });
  }
}

