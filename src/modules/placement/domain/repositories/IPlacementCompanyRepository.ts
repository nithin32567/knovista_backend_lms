import {
  PlacementAuthStatus,
  PlacementCompany,
  PlacementCompanyStatus,
} from '../entities/PlacementCompany';
import {
  InterviewRoundOrder,
  PlacementDetail,
  PlacementDetailStatus,
} from '../entities/PlacementDetail';

export interface PlacementCompanyListFilters {
  sectionId?: number | undefined;
  dateFrom?: Date | undefined;
  dateTo?: Date | undefined;
  name?: string | undefined;
  location?: string | undefined;
  contactPerson?: string | undefined;
  contactNumber?: string | undefined;
  createdUser?: string | undefined;
}

export interface CreatePlacementCompanyData {
  name: string;
  noOfVaccancies: number | null;
  date: Date | null;
  contactPerson: string | null;
  contactNumber: string | null;
  intershipProgram: number | null;
  email: string | null;
  location: string | null;
  salaryPackage: string | null;
  jobDescription: string | null;
  status: PlacementCompanyStatus;
  createdBy: number;
  updatedBy: number;
  authStatus: PlacementAuthStatus;
  authAt: Date | null;
  authBy: number | null;
}

export interface UpdatePlacementCompanyData {
  name?: string | undefined;
  noOfVaccancies?: number | null | undefined;
  date?: Date | null | undefined;
  contactPerson?: string | null | undefined;
  contactNumber?: string | null | undefined;
  intershipProgram?: number | null | undefined;
  email?: string | null | undefined;
  location?: string | null | undefined;
  salaryPackage?: string | null | undefined;
  jobDescription?: string | null | undefined;
  status?: PlacementCompanyStatus | undefined;
  updatedBy: number;
  authStatus?: PlacementAuthStatus | undefined;
  authAt?: Date | null | undefined;
  authBy?: number | null | undefined;
}

export interface ApprovePlacementCompanyData {
  authStatus: PlacementAuthStatus;
  authBy: number;
  authAt: Date;
}

export interface AssignStudentToCompanyData {
  companyId: number;
  studentId: number;
  remarks: string | null;
  status: PlacementDetailStatus;
  createdBy: number;
}

export interface UpdatePlacementRoundData {
  order: InterviewRoundOrder;
  status: PlacementDetailStatus;
  updatedBy: number;
  interviewDate?: Date | undefined;
  remarks?: string | undefined;
  isHold: boolean;
}

export interface IPlacementCompanyRepository {
  sectionExists(sectionId: number): Promise<boolean>;
  studentExists(studentId: number): Promise<boolean>;
  listCompanies(filters: PlacementCompanyListFilters): Promise<PlacementCompany[]>;
  findCompanyById(id: number): Promise<PlacementCompany | null>;
  createCompany(data: CreatePlacementCompanyData): Promise<PlacementCompany>;
  updateCompany(id: number, data: UpdatePlacementCompanyData): Promise<PlacementCompany>;
  approveCompanyAuthStatus(id: number, data: ApprovePlacementCompanyData): Promise<PlacementCompany>;
  softDeleteCompany(id: number, updatedBy: number): Promise<PlacementCompany>;
  isStudentAssignedToCompany(companyId: number, studentId: number): Promise<boolean>;
  assignStudent(data: AssignStudentToCompanyData): Promise<PlacementDetail>;
  findDetailById(id: number): Promise<PlacementDetail | null>;
  updateDetailRoundStatus(id: number, data: UpdatePlacementRoundData): Promise<PlacementDetail>;
  fetchDetailsByCompanyId(companyId: number): Promise<PlacementDetail[]>;
}

