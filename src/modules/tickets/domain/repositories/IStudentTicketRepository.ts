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

export interface IStudentTicketRepository {
  listByStudentId(studentId: number): Promise<StudentTicket[]>;
  listForStaff(scope: StaffTicketScope, filters: StaffTicketFilters): Promise<StaffTicket[]>;
}

export type StaffTicketScope = { type: 'all' } | { type: 'forwarded'; staffId: number };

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
