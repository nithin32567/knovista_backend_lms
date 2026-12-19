export type TicketAttachmentDirectory = 'attachments' | 'reply_attachments';

export interface StudentTicket {
  id: number;
  studentId: number;
  title: string;
  description: string;
  status: string;
  attachments: string[];
  assignedTo: string | null;
  assignedBy: number | null;
  repliedComment: string | null;
  repliedBy: number | null;
  repliedOn: Date | null;
  replyAttachments: string[];
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface StaffTicketScopeAll {
  type: 'all';
}

export interface StaffTicketScopeForwarded {
  type: 'forwarded';
  staffId: number;
}

export type StaffTicketScope = StaffTicketScopeAll | StaffTicketScopeForwarded;

export interface StaffTicketFilters {
  studentId?: number | undefined;
  status?: string | undefined;
  forwardedTo?: number | undefined;
}

export interface TicketContact {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  mobileNo: string | null;
}

export interface StaffTicket extends StudentTicket {
  student: TicketContact;
  tutor: TicketContact | null;
  assignedByDetails: TicketContact | null;
  forwardedTo: number | null;
  forwardedToDetails: TicketContact | null;
  repliedByDetails: TicketContact | null;
  closedBy: number | null;
  closedByDetails: TicketContact | null;
  closedOn: Date | null;
}

export interface TicketState {
  id: number;
  studentId: number;
  status: string;
  forwardedTo: number | null;
  attachments: string[];
  replyAttachments: string[];
}

export interface AssignTicketData {
  ticketId: number;
  forwardedTo: number;
  assignedBy: number;
}

export type AssignTicketResult =
  | { status: 'updated'; ticket: StaffTicket; forwardedToDetails: TicketContact | null }
  | { status: 'not_found' }
  | { status: 'invalid_state' };

export interface ReplyTicketData {
  ticketId: number;
  repliedComment: string;
  repliedBy: number;
  repliedOn: Date;
  replyAttachment1: string | null;
  replyAttachment2: string | null;
  replyAttachment3: string | null;
}

export type ReplyTicketResult =
  | { status: 'updated'; ticket: StudentTicket }
  | { status: 'not_found' }
  | { status: 'invalid_state' };

export interface CloseTicketData {
  ticketId: number;
  closedBy: number;
  closedOn: Date;
}

export type CloseTicketResult =
  | { status: 'updated'; ticket: { id: number; status: string; closedBy: number; closedOn: Date } }
  | { status: 'not_found' }
  | { status: 'invalid_state' };

export interface CreateTicketData {
  studentId: number;
  title: string;
  description: string;
  attachment1: string | null;
  attachment2: string | null;
  attachment3: string | null;
  attachment4: string | null;
  attachment5: string | null;
}

export interface IStudentTicketRepository {
  listByStudentId(studentId: number): Promise<StudentTicket[]>;
  listForStaff(scope: StaffTicketScope, filters: StaffTicketFilters): Promise<StaffTicket[]>;
  findById(ticketId: number): Promise<TicketState | null>;
  findActiveStaffById(staffId: number): Promise<TicketContact | null>;
  createTicket(data: CreateTicketData): Promise<StudentTicket>;
  assignTicket(data: AssignTicketData): Promise<AssignTicketResult>;
  replyTicket(data: ReplyTicketData): Promise<ReplyTicketResult>;
  closeTicket(data: CloseTicketData): Promise<CloseTicketResult>;
}
