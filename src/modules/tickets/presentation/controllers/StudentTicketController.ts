import { NextFunction, Request, Response } from 'express';
import { env } from '../../../../config/env';
import { UnauthorizedError } from '../../../../shared/errors/UnauthorizedError';
import { sendSuccess } from '../../../../shared/utils/response';
import {
  AssignTicketBodySchema,
  CloseTicketBodySchema,
  CreateTicketBodySchema,
  ListStaffTicketsQuerySchema,
  ListStudentTicketsQuerySchema,
  ReplyTicketBodySchema,
  TicketAttachmentParamSchema,
  TicketIdParamSchema,
} from '../../application/dto/StudentTicketDTO';
import { AssignStudentTicketUseCase } from '../../application/use-cases/AssignStudentTicketUseCase';
import { CloseStudentTicketUseCase } from '../../application/use-cases/CloseStudentTicketUseCase';
import { CreateStudentTicketUseCase } from '../../application/use-cases/CreateStudentTicketUseCase';
import { GetTicketAttachmentUseCase } from '../../application/use-cases/GetTicketAttachmentUseCase';
import { ListStaffTicketsUseCase } from '../../application/use-cases/ListStaffTicketsUseCase';
import { ListStudentTicketsUseCase } from '../../application/use-cases/ListStudentTicketsUseCase';
import { ReplyStudentTicketUseCase } from '../../application/use-cases/ReplyStudentTicketUseCase';
import {
  StaffTicket,
  StudentTicket,
  TicketAttachmentDirectory,
  TicketContact,
} from '../../domain/repositories/IStudentTicketRepository';
import {
  cleanupUploadedCreateFiles,
  cleanupUploadedReplyFiles,
  deleteStoredReplyAttachments,
  extractUploadedCreateFiles,
  extractUploadedReplyFiles,
  getRelativeCreateAttachmentPath,
  getRelativeReplyAttachmentPath,
} from '../../infrastructure/upload/ticketUploadMiddleware';

function toAttachmentUrls(
  ticketId: number,
  paths: string[],
  directory: TicketAttachmentDirectory
): string[] {
  const prefix = `student_tickets/${directory}/`;
  const base = env.APP_URL.replace(/\/$/, '');
  return paths.flatMap((value) => {
    const normalized = value.replace(/^public\//, '');
    if (!normalized.startsWith(prefix)) return [];
    const name = normalized.slice(prefix.length);
    if (!name || name === '.' || name === '..' || /[\/\\]/.test(name)) return [];
    return [`${base}/api/student-tickets/${ticketId}/attachments/${directory}/${encodeURIComponent(name)}`];
  });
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

function toStudentTicketResponse(ticket: StudentTicket) {
  return {
    id: ticket.id,
    student_id: ticket.studentId,
    title: ticket.title,
    description: ticket.description,
    attachments: toAttachmentUrls(ticket.id, ticket.attachments, 'attachments'),
    assigned_to: ticket.assignedTo,
    assigned_by: ticket.assignedBy,
    status: ticket.status,
    replied_comment: ticket.repliedComment,
    replied_by: ticket.repliedBy,
    replied_on: ticket.repliedOn?.toISOString() ?? null,
    reply_attachments: toAttachmentUrls(ticket.id, ticket.replyAttachments, 'reply_attachments'),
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

export class StudentTicketController {
  constructor(
    private readonly listStudentTicketsUseCase: ListStudentTicketsUseCase,
    private readonly listStaffTicketsUseCase: ListStaffTicketsUseCase,
    private readonly createStudentTicketUseCase: CreateStudentTicketUseCase,
    private readonly assignStudentTicketUseCase: AssignStudentTicketUseCase,
    private readonly replyStudentTicketUseCase: ReplyStudentTicketUseCase,
    private readonly closeStudentTicketUseCase: CloseStudentTicketUseCase,
    private readonly getTicketAttachmentUseCase: GetTicketAttachmentUseCase
  ) {}

  create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const uploadedFiles = extractUploadedCreateFiles(req);
    try {
      const user = req.user;
      if (!user || user.type !== 'student') {
        throw new UnauthorizedError('Student authentication required');
      }

      const body = CreateTicketBodySchema.parse(req.body);
      const attachmentPaths = uploadedFiles.map(getRelativeCreateAttachmentPath);

      const ticket = await this.createStudentTicketUseCase.execute(user.id, {
        studentId: body.student_id,
        title: body.title,
        description: body.description,
        attachments: attachmentPaths,
      });

      sendSuccess(
        res,
        {
          id: ticket.id,
          student_id: ticket.studentId,
          title: ticket.title,
          description: ticket.description,
          status: ticket.status,
          attachments: toAttachmentUrls(ticket.id, ticket.attachments, 'attachments'),
          created_at: ticket.createdAt?.toISOString() ?? null,
        },
        'Ticket created successfully',
        201
      );
    } catch (error) {
      cleanupUploadedCreateFiles(uploadedFiles);
      next(error);
    }
  };

  list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = req.user;
      if (!user) throw new UnauthorizedError('Authentication required');

      if (user.type === 'student') {
        const query = ListStudentTicketsQuerySchema.parse(req.query);
        const tickets = await this.listStudentTicketsUseCase.execute(user.id, query.student_id);
        sendSuccess(res, tickets.map(toStudentTicketResponse));
        return;
      }

      const query = ListStaffTicketsQuerySchema.parse(req.query);
      const tickets = await this.listStaffTicketsUseCase.execute(user, {
        studentId: query.student_id,
        status: query.status,
        forwardedTo: query.forwarded_to,
      });
      sendSuccess(res, tickets.map(toStaffTicketResponse));
    } catch (error) {
      next(error);
    }
  };

  assign = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = req.user;
      if (!user) throw new UnauthorizedError('Authentication required');

      const params = TicketIdParamSchema.parse(req.params);
      const body = AssignTicketBodySchema.parse(req.body);
      const result = await this.assignStudentTicketUseCase.execute(user, {
        ticketId: params.id,
        forwardedTo: body.forwarded_to,
      });

      sendSuccess(
        res,
        {
          ticket: toStaffTicketResponse(result.ticket),
          forwarded_to_details: toContactResponse(result.forwardedToDetails),
        },
        'Ticket forwarded successfully'
      );
    } catch (error) {
      next(error);
    }
  };

  reply = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const uploadedFiles = extractUploadedReplyFiles(req);
    try {
      const user = req.user;
      if (!user) throw new UnauthorizedError('Authentication required');

      const params = TicketIdParamSchema.parse(req.params);
      const body = ReplyTicketBodySchema.parse(req.body);
      const files = req.files as Record<string, Express.Multer.File[]> | undefined;
      const file1 = files?.['reply_attachment1']?.[0];
      const file2 = files?.['reply_attachment2']?.[0];
      const file3 = files?.['reply_attachment3']?.[0];

      const result = await this.replyStudentTicketUseCase.execute(user, {
        ticketId: params.id,
        repliedComment: body.replied_comment,
        replyAttachment1: file1 ? getRelativeReplyAttachmentPath(file1) : null,
        replyAttachment2: file2 ? getRelativeReplyAttachmentPath(file2) : null,
        replyAttachment3: file3 ? getRelativeReplyAttachmentPath(file3) : null,
      });

      deleteStoredReplyAttachments(result.replacedAttachments);

      sendSuccess(
        res,
        {
          id: result.ticket.id,
          replied_comment: result.ticket.repliedComment,
          replied_on: result.ticket.repliedOn?.toISOString() ?? null,
          replied_by: result.ticket.repliedBy,
          reply_attachments: toAttachmentUrls(
            result.ticket.id,
            result.ticket.replyAttachments,
            'reply_attachments'
          ),
          status: result.ticket.status,
        },
        'Ticket replied and resolved successfully'
      );
    } catch (error) {
      cleanupUploadedReplyFiles(uploadedFiles);
      next(error);
    }
  };

  close = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = req.user;
      if (!user) throw new UnauthorizedError('Authentication required');

      const body = CloseTicketBodySchema.parse(req.body);
      const closed = await this.closeStudentTicketUseCase.execute(user, body.ticket_id);

      sendSuccess(
        res,
        {
          id: closed.id,
          status: closed.status,
          closed_by: closed.closedBy,
          closed_on: closed.closedOn.toISOString(),
        },
        'Ticket closed successfully'
      );
    } catch (error) {
      next(error);
    }
  };

  attachment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = req.user;
      if (!user) throw new UnauthorizedError('Authentication required');

      const params = TicketAttachmentParamSchema.parse(req.params);
      const file = await this.getTicketAttachmentUseCase.execute(user, {
        ticketId: params.id,
        directory: params.directory,
        filename: params.filename,
      });

      res.setHeader('Content-Type', file.mimeType);
      res.setHeader('Content-Disposition', 'attachment');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, no-store');
      res.sendFile(file.filePath, (err) => {
        if (err && !res.headersSent) {
          next(err);
        }
      });
    } catch (error) {
      next(error);
    }
  };
}

