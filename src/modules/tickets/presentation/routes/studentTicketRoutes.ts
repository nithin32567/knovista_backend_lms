import { Router } from 'express';
import { prisma } from '../../../../config/database';
import { authenticate } from '../../../../shared/middleware/authenticate';
import { requireRole } from '../../../../shared/middleware/requireRole';
import { AssignStudentTicketUseCase } from '../../application/use-cases/AssignStudentTicketUseCase';
import { CloseStudentTicketUseCase } from '../../application/use-cases/CloseStudentTicketUseCase';
import { CreateStudentTicketUseCase } from '../../application/use-cases/CreateStudentTicketUseCase';
import { GetTicketAttachmentUseCase } from '../../application/use-cases/GetTicketAttachmentUseCase';
import { ListStaffTicketsUseCase } from '../../application/use-cases/ListStaffTicketsUseCase';
import { ListStudentTicketsUseCase } from '../../application/use-cases/ListStudentTicketsUseCase';
import { ReplyStudentTicketUseCase } from '../../application/use-cases/ReplyStudentTicketUseCase';
import { PrismaStudentTicketRepository } from '../../infrastructure/persistence/PrismaStudentTicketRepository';
import {
  handleTicketCreateUpload,
  handleTicketReplyUpload,
} from '../../infrastructure/upload/ticketUploadMiddleware';
import { StudentTicketController } from '../controllers/StudentTicketController';

export function createStudentTicketRouter(): Router {
  const router = Router();
  const repository = new PrismaStudentTicketRepository(prisma);

  const controller = new StudentTicketController(
    new ListStudentTicketsUseCase(repository),
    new ListStaffTicketsUseCase(repository),
    new CreateStudentTicketUseCase(repository),
    new AssignStudentTicketUseCase(repository),
    new ReplyStudentTicketUseCase(repository),
    new CloseStudentTicketUseCase(repository),
    new GetTicketAttachmentUseCase(repository)
  );

  const manageTickets = requireRole(['Admin', 'Team Lead']);
  const replyTickets = requireRole(['Admin', 'Team Lead', 'Tutor', 'Placement Officer', 'Quality Analyst']);

  router.post('/student/tickets', authenticate('student'), handleTicketCreateUpload, controller.create);
  router.get('/student/tickets/list', authenticate('any'), controller.list);

  router.post('/student-tickets/close', authenticate('institution_user'), manageTickets, controller.close);
  router.post('/student-tickets/:id/assign', authenticate('institution_user'), manageTickets, controller.assign);
  router.post(
    '/student-tickets/:id/reply',
    authenticate('institution_user'),
    replyTickets,
    handleTicketReplyUpload,
    controller.reply
  );
  router.get('/student-tickets/:id/attachments/:directory/:filename', authenticate('any'), controller.attachment);

  return router;
}
