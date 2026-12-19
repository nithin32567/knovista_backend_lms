import { Student } from '../entities/Student';
import { StudentBlockReason } from '../entities/StudentBlockReason';

export interface StudentFilterParams {
  page: number;
  perPage: number;
  keyword?: string | undefined;
  status?: string | undefined;
  location?: string | undefined;
  loginStatus?: string | undefined;
  allowedStudentIds?: number[] | undefined;
  creatorId?: number | undefined;
}

export interface CreateStudentParams {
  firstName: string;
  lastName: string;
  gender: string;
  dateOfBirth?: Date | null | undefined;
  mobileNo: string;
  alternateMobileNo?: string | null | undefined;
  parentMobileNo?: string | null | undefined;
  parentName?: string | null | undefined;
  address?: string | null | undefined;
  location?: string | null | undefined;
  pincode?: string | null | undefined;
  state?: string | null | undefined;
  email: string;
  username: string;
  passwordHash: string;
  qualification?: string | null | undefined;
  specialCategoryId?: number | null | undefined;
  salesPersonName?: string | null | undefined;
  salesPersonPhone?: string | null | undefined;
  paidAmount?: number | undefined;
  createdBy: number;
  updatedBy: number;
}

export interface UpdateStudentParams {
  firstName?: string | undefined;
  lastName?: string | undefined;
  gender?: string | undefined;
  dateOfBirth?: Date | null | undefined;
  mobileNo?: string | undefined;
  alternateMobileNo?: string | null | undefined;
  parentMobileNo?: string | null | undefined;
  parentName?: string | null | undefined;
  address?: string | null | undefined;
  location?: string | null | undefined;
  pincode?: string | null | undefined;
  state?: string | null | undefined;
  email?: string | undefined;
  qualification?: string | null | undefined;
  specialCategoryId?: number | null | undefined;
  salesPersonName?: string | null | undefined;
  salesPersonPhone?: string | null | undefined;
  paidAmount?: number | undefined;
  updatedBy: number;
}

export interface BlockStudentParams {
  studentId: number;
  reasonId: number;
  description?: string | undefined;
  blockedBy: number;
}

export interface DropStudentParams {
  studentId: number;
  reason?: string | undefined;
  droppedBy: number;
}

export interface StudentSearchSectionItem {
  student_section_id: number;
  batch_id: number;
  batch_name: string | null;
  section_id: number;
  section_name: string | null;
  section_amount: number | null;
  status: string;
  expected_start_date: string | null;
  expected_end_date: string | null;
  actual_start_date: string | null;
  actual_end_date: string | null;
}

export interface StudentSearchResultItem {
  id: number;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string;
  username: string;
  mobile_no: string;
  status: string;
  sections: StudentSearchSectionItem[];
  created_at: string | null;
  updated_at: string | null;
}

export interface StudentSearchParams {
  firstName?: string | undefined;
  lastName?: string | undefined;
  email?: string | undefined;
  status?: string | undefined;
  batchId?: number | undefined;
  sectionId?: number | undefined;
  page?: number | undefined;
  perPage?: number | undefined;
  allowedStudentIds?: number[] | undefined;
  creatorId?: number | undefined;
}

export interface IStudentRepository {
  findMany(filters: StudentFilterParams): Promise<{ students: Student[]; total: number }>;
  searchStudents(params: StudentSearchParams): Promise<{ items: StudentSearchResultItem[]; total: number }>;
  findById(id: number): Promise<Student | null>;
  findByEmail(email: string): Promise<Student | null>;
  findByUsername(username: string): Promise<Student | null>;
  findByMobile(mobile: string): Promise<Student | null>;
  create(data: CreateStudentParams): Promise<Student>;
  update(id: number, data: UpdateStudentParams): Promise<Student>;
  updatePassword(id: number, passwordHash: string, updatedBy?: number | undefined): Promise<void>;
  updateProfilePic(id: number, profilePicPath: string, updatedBy: number): Promise<void>;
  updateStatus(id: number, status: string, updatedBy: number): Promise<void>;
  updateLoginStatus(id: number, loginStatus: string): Promise<void>;
  blockStudent(params: BlockStudentParams): Promise<void>;
  unblockStudent(studentId: number, unblockedBy: number): Promise<void>;
  dropStudent(params: DropStudentParams): Promise<void>;
  undropStudent(studentId: number, updatedBy: number): Promise<void>;
  unblockModules(studentId: number, studentSectionId: number): Promise<void>;
  softDelete(id: number, deletedBy: number): Promise<void>;
  findBlockReasons(): Promise<StudentBlockReason[]>;
}

