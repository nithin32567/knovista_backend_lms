import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '../../shared/errors/AppError';
import { ForbiddenError } from '../../shared/errors/ForbiddenError';
import { NotFoundError } from '../../shared/errors/NotFoundError';
import { ValidationError } from '../../shared/errors/ValidationError';
import { AssignStudentTicketUseCase } from '../../modules/tickets/application/use-cases/AssignStudentTicketUseCase';
import { CloseStudentTicketUseCase } from '../../modules/tickets/application/use-cases/CloseStudentTicketUseCase';
import { CreateStudentTicketUseCase } from '../../modules/tickets/application/use-cases/CreateStudentTicketUseCase';
import { GetTicketAttachmentUseCase } from '../../modules/tickets/application/use-cases/GetTicketAttachmentUseCase';
import { ReplyStudentTicketUseCase } from '../../modules/tickets/application/use-cases/ReplyStudentTicketUseCase';
import {
  IStudentTicketRepository,
  StaffTicket,
  StudentTicket,
  TicketContact,
  TicketState,
} from '../../modules/tickets/domain/repositories/IStudentTicketRepository';

const contact: TicketContact = {
  id: 22,
  firstName: 'Ravi',
  lastName: 'Tutor',
  email: 'ravi@example.test',
  mobileNo: '9876543210',
};

const baseStudentTicket: StudentTicket = {
  id: 10,
  studentId: 5,
  title: 'Login issue',
  description: 'Cannot login',
  status: 'Open',
  attachments: ['public/student_tickets/attachments/doc.pdf'],
  assignedTo: null,
  assignedBy: null,
  repliedComment: null,
  repliedBy: null,
  repliedOn: null,
  replyAttachments: [],
  createdAt: new Date('2026-12-01T10:00:00Z'),
  updatedAt: null,
};

const baseStaffTicket: StaffTicket = {
  ...baseStudentTicket,
  status: 'In Progress',
  assignedBy: 1,
  forwardedTo: 22,
  forwardedToDetails: contact,
  assignedByDetails: { ...contact, id: 1, firstName: 'Admin' },
  student: { ...contact, id: 5, firstName: 'Asha' },
  tutor: contact,
  repliedByDetails: null,
  closedBy: null,
  closedByDetails: null,
  closedOn: null,
};

function createRepoMock(): { [K in keyof IStudentTicketRepository]: ReturnType<typeof vi.fn> } {
  return {
    listByStudentId: vi.fn(),
    listForStaff: vi.fn(),
    findById: vi.fn(),
    findActiveStaffById: vi.fn(),
    createTicket: vi.fn(),
    assignTicket: vi.fn(),
    replyTicket: vi.fn(),
    closeTicket: vi.fn(),
  };
}

let tempDir: string | null = null;

afterEach(() => {
  if (tempDir && fs.existsSync(tempDir)) {
    fs.rmSync(tempDir, { recursive: true, force: true });
    tempDir = null;
  }
});

describe('CreateStudentTicketUseCase', () => {
  it('creates a ticket for the authenticated student with up to 5 attachments', async () => {
    const repo = createRepoMock();
    repo.createTicket.mockResolvedValue({
      ...baseStudentTicket,
      id: 11,
      attachments: ['student_tickets/attachments/a.pdf', 'student_tickets/attachments/b.png'],
    });

    const useCase = new CreateStudentTicketUseCase(repo);
    const result = await useCase.execute(5, {
      studentId: 5,
      title: 'Login issue',
      description: 'Cannot login',
      attachments: ['student_tickets/attachments/a.pdf', 'student_tickets/attachments/b.png'],
    });

    expect(repo.createTicket).toHaveBeenCalledWith({
      studentId: 5,
      title: 'Login issue',
      description: 'Cannot login',
      attachment1: 'student_tickets/attachments/a.pdf',
      attachment2: 'student_tickets/attachments/b.png',
      attachment3: null,
      attachment4: null,
      attachment5: null,
    });
    expect(result.id).toBe(11);
  });

  it('rejects creating a ticket for another student', async () => {
    const repo = createRepoMock();
    const useCase = new CreateStudentTicketUseCase(repo);

    await expect(
      useCase.execute(5, {
        studentId: 99,
        title: 'Spoofed',
        description: 'Wrong student',
        attachments: [],
      })
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(repo.createTicket).not.toHaveBeenCalled();
  });
});

describe('AssignStudentTicketUseCase', () => {
  it('assigns ticket using authenticated actor id and returns hydrated ticket', async () => {
    const repo = createRepoMock();
    repo.findActiveStaffById.mockResolvedValue(contact);
    repo.assignTicket.mockResolvedValue({
      status: 'updated',
      ticket: baseStaffTicket,
      forwardedToDetails: contact,
    });

    const useCase = new AssignStudentTicketUseCase(repo);
    const result = await useCase.execute(
      { id: 1, type: 'institution_user', role: 'Admin' },
      { ticketId: 10, forwardedTo: 22 }
    );

    expect(repo.assignTicket).toHaveBeenCalledWith({
      ticketId: 10,
      forwardedTo: 22,
      assignedBy: 1,
    });
    expect(result.forwardedToDetails).toEqual(contact);
  });

  it('rejects non-admin roles', async () => {
    const repo = createRepoMock();
    const useCase = new AssignStudentTicketUseCase(repo);

    await expect(
      useCase.execute(
        { id: 22, type: 'institution_user', role: 'Tutor' },
        { ticketId: 10, forwardedTo: 22 }
      )
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('rejects inactive or unknown staff target', async () => {
    const repo = createRepoMock();
    repo.findActiveStaffById.mockResolvedValue(null);
    const useCase = new AssignStudentTicketUseCase(repo);

    await expect(
      useCase.execute(
        { id: 1, type: 'institution_user', role: 'Team Lead' },
        { ticketId: 10, forwardedTo: 999 }
      )
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects assigning closed or resolved tickets', async () => {
    const repo = createRepoMock();
    repo.findActiveStaffById.mockResolvedValue(contact);
    repo.assignTicket.mockResolvedValue({ status: 'invalid_state' });
    const useCase = new AssignStudentTicketUseCase(repo);

    await expect(
      useCase.execute(
        { id: 1, type: 'institution_user', role: 'Admin' },
        { ticketId: 10, forwardedTo: 22 }
      )
    ).rejects.toMatchObject({ statusCode: 400, errorCode: 'TICKET_INVALID_STATE' });
  });
});

describe('ReplyStudentTicketUseCase', () => {
  it('allows forwarded tutor to reply to non-open ticket and tracks replaced attachments', async () => {
    const repo = createRepoMock();
    const existing: TicketState = {
      id: 10,
      studentId: 5,
      status: 'In Progress',
      forwardedTo: 22,
      attachments: [],
      replyAttachments: ['student_tickets/reply_attachments/old.pdf'],
    };
    repo.findById.mockResolvedValue(existing);
    repo.replyTicket.mockResolvedValue({
      status: 'updated',
      ticket: {
        ...baseStudentTicket,
        status: 'Resolved',
        repliedComment: 'Fixed',
        repliedBy: 22,
        replyAttachments: ['student_tickets/reply_attachments/new.pdf'],
      },
    });

    const useCase = new ReplyStudentTicketUseCase(repo);
    const result = await useCase.execute(
      { id: 22, type: 'institution_user', role: 'Tutor' },
      {
        ticketId: 10,
        repliedComment: 'Fixed',
        replyAttachment1: 'student_tickets/reply_attachments/new.pdf',
        replyAttachment2: null,
        replyAttachment3: null,
      }
    );

    expect(result.ticket.status).toBe('Resolved');
    expect(result.replacedAttachments).toEqual(['student_tickets/reply_attachments/old.pdf']);
    expect(repo.replyTicket).toHaveBeenCalledWith(expect.objectContaining({ repliedBy: 22 }));
  });

  it('denies tutor replying to ticket not forwarded to them or still open', async () => {
    const repo = createRepoMock();
    repo.findById.mockResolvedValue({
      id: 10,
      studentId: 5,
      status: 'Open',
      forwardedTo: 22,
      attachments: [],
      replyAttachments: [],
    });

    const useCase = new ReplyStudentTicketUseCase(repo);
    await expect(
      useCase.execute(
        { id: 22, type: 'institution_user', role: 'Tutor' },
        {
          ticketId: 10,
          repliedComment: 'Attempting reply',
          replyAttachment1: null,
          replyAttachment2: null,
          replyAttachment3: null,
        }
      )
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('rejects replying to a closed ticket', async () => {
    const repo = createRepoMock();
    repo.findById.mockResolvedValue({
      id: 10,
      studentId: 5,
      status: 'Closed',
      forwardedTo: 22,
      attachments: [],
      replyAttachments: [],
    });

    const useCase = new ReplyStudentTicketUseCase(repo);
    await expect(
      useCase.execute(
        { id: 1, type: 'institution_user', role: 'Admin' },
        {
          ticketId: 10,
          repliedComment: 'Late reply',
          replyAttachment1: null,
          replyAttachment2: null,
          replyAttachment3: null,
        }
      )
    ).rejects.toBeInstanceOf(AppError);
  });
});

describe('CloseStudentTicketUseCase', () => {
  it('closes ticket using authenticated actor id', async () => {
    const repo = createRepoMock();
    const closedOn = new Date('2026-12-19T10:00:00Z');
    repo.closeTicket.mockResolvedValue({
      status: 'updated',
      ticket: { id: 10, status: 'Closed', closedBy: 1, closedOn },
    });

    const useCase = new CloseStudentTicketUseCase(repo);
    const result = await useCase.execute({ id: 1, type: 'institution_user', role: 'Admin' }, 10);

    expect(result).toEqual({ id: 10, status: 'Closed', closedBy: 1, closedOn });
  });

  it('throws NotFoundError when ticket does not exist', async () => {
    const repo = createRepoMock();
    repo.closeTicket.mockResolvedValue({ status: 'not_found' });
    const useCase = new CloseStudentTicketUseCase(repo);

    await expect(
      useCase.execute({ id: 1, type: 'institution_user', role: 'Admin' }, 999)
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe('GetTicketAttachmentUseCase', () => {
  it('returns attachment metadata for authorized student and admin', async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'knovista-tickets-'));
    const attachmentsDir = path.join(tempDir, 'attachments');
    fs.mkdirSync(attachmentsDir, { recursive: true });
    const filePath = path.join(attachmentsDir, 'proof.pdf');
    fs.writeFileSync(filePath, 'pdf-bytes');

    const repo = createRepoMock();
    repo.findById.mockResolvedValue({
      id: 10,
      studentId: 5,
      status: 'In Progress',
      forwardedTo: 22,
      attachments: ['public/student_tickets/attachments/proof.pdf'],
      replyAttachments: [],
    });

    const useCase = new GetTicketAttachmentUseCase(repo, tempDir);
    const studentResult = await useCase.execute(
      { id: 5, type: 'student' },
      { ticketId: 10, directory: 'attachments', filename: 'proof.pdf' }
    );
    expect(studentResult).toEqual({
      filePath,
      fileName: 'proof.pdf',
      mimeType: 'application/pdf',
    });

    const staffResult = await useCase.execute(
      { id: 22, type: 'institution_user', role: 'Tutor' },
      { ticketId: 10, directory: 'attachments', filename: 'proof.pdf' }
    );
    expect(staffResult.filePath).toBe(filePath);
  });

  it('rejects unauthorized access and unreferenced filenames', async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'knovista-tickets-'));
    const attachmentsDir = path.join(tempDir, 'attachments');
    fs.mkdirSync(attachmentsDir, { recursive: true });
    fs.writeFileSync(path.join(attachmentsDir, 'proof.pdf'), 'pdf-bytes');
    fs.writeFileSync(path.join(attachmentsDir, 'other.pdf'), 'other-bytes');

    const repo = createRepoMock();
    repo.findById.mockResolvedValue({
      id: 10,
      studentId: 5,
      status: 'Open',
      forwardedTo: 22,
      attachments: ['student_tickets/attachments/proof.pdf'],
      replyAttachments: [],
    });

    const useCase = new GetTicketAttachmentUseCase(repo, tempDir);

    await expect(
      useCase.execute(
        { id: 99, type: 'student' },
        { ticketId: 10, directory: 'attachments', filename: 'proof.pdf' }
      )
    ).rejects.toBeInstanceOf(ForbiddenError);

    await expect(
      useCase.execute(
        { id: 22, type: 'institution_user', role: 'Tutor' },
        { ticketId: 10, directory: 'attachments', filename: 'proof.pdf' }
      )
    ).rejects.toBeInstanceOf(ForbiddenError);

    await expect(
      useCase.execute(
        { id: 1, type: 'institution_user', role: 'Admin' },
        { ticketId: 10, directory: 'attachments', filename: 'other.pdf' }
      )
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

