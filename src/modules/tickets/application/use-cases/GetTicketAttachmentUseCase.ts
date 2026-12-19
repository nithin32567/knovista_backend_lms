import fs from 'fs';
import path from 'path';
import { ForbiddenError } from '../../../../shared/errors/ForbiddenError';
import { NotFoundError } from '../../../../shared/errors/NotFoundError';
import {
  IStudentTicketRepository,
  TicketAttachmentDirectory,
} from '../../domain/repositories/IStudentTicketRepository';
import { TicketStaffActor } from './AssignStudentTicketUseCase';

const FORWARDED_STAFF_ROLES = new Set(['Tutor', 'Placement Officer', 'Quality Analyst']);

const MIME_MAP: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

export interface GetTicketAttachmentInput {
  ticketId: number;
  directory: TicketAttachmentDirectory;
  filename: string;
}

export interface GetTicketAttachmentOutput {
  filePath: string;
  fileName: string;
  mimeType: string;
}

export class GetTicketAttachmentUseCase {
  constructor(
    private readonly repository: IStudentTicketRepository,
    private readonly storageRoot: string = path.resolve(process.cwd(), 'uploads', 'student_tickets')
  ) {}

  async execute(
    actor: TicketStaffActor,
    input: GetTicketAttachmentInput
  ): Promise<GetTicketAttachmentOutput> {
    const ticket = await this.repository.findById(input.ticketId);
    if (!ticket) {
      throw new NotFoundError('Ticket not found');
    }

    const canStudentAccess = actor.type === 'student' && ticket.studentId === actor.id;
    const canAdminAccess =
      actor.type === 'institution_user' &&
      (actor.role === 'Admin' || actor.role === 'Team Lead');
    const canForwardedAccess =
      actor.type === 'institution_user' &&
      actor.role !== undefined &&
      FORWARDED_STAFF_ROLES.has(actor.role) &&
      ticket.forwardedTo === actor.id &&
      ticket.status !== 'Open';

    if (!canStudentAccess && !canAdminAccess && !canForwardedAccess) {
      throw new ForbiddenError('You do not have access to this ticket attachment');
    }

    const storedPaths = input.directory === 'attachments' ? ticket.attachments : ticket.replyAttachments;
    const expectedPrefix = `student_tickets/${input.directory}/`;
    const matched = storedPaths.some((storedPath) => {
      const normalized = storedPath.replace(/^public\//, '');
      if (!normalized.startsWith(expectedPrefix)) return false;
      const storedName = normalized.slice(expectedPrefix.length);
      return storedName === input.filename;
    });

    if (!matched) {
      throw new NotFoundError('Attachment not found');
    }

    const directoryRoot = path.resolve(this.storageRoot, input.directory);
    const filePath = path.resolve(directoryRoot, input.filename);

    if (!filePath.startsWith(`${directoryRoot}${path.sep}`) || !fs.existsSync(filePath)) {
      throw new NotFoundError('Attachment file not found on disk');
    }

    const ext = path.extname(filePath).toLowerCase();
    const mimeType = MIME_MAP[ext] ?? 'application/octet-stream';

    return {
      filePath,
      fileName: path.basename(filePath),
      mimeType,
    };
  }
}

