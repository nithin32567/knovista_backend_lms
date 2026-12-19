import {
  CertificateType,
  StudentSectionCertificate,
} from '../entities/Certificate';

export interface CertificateActorContext {
  userId: number;
  roleName: string;
}

export interface ListCertificatesFilter {
  studentId?: number | undefined;
  studentSectionId?: number | undefined;
  certificateTypeId?: number | undefined;
  status?: string | undefined;
  batchName?: string | undefined;
  programName?: string | undefined;
  loginStatus?: boolean | undefined;
  keyword?: string | undefined;
  page: number;
  perPage: number;
  actor?: CertificateActorContext | undefined;
}

export interface CreateCertificateRecordInput {
  studentSectionId: number;
  certificateTypeId: number;
  startDate: Date | null;
  endDate: Date | null;
  isPlacementNeeded: boolean;
  createdBy: number;
  year: number;
}

export interface UpdateGeneratedCertificateInput {
  id: number;
  certificateNumber: string;
  certificateFilePath: string;
  updatedBy: number;
}

export interface ICertificateRepository {
  listTypes(status?: string): Promise<CertificateType[]>;
  findTypeById(id: number): Promise<CertificateType | null>;
  studentSectionExists(id: number): Promise<boolean>;
  listCertificates(
    filter: ListCertificatesFilter
  ): Promise<{ items: StudentSectionCertificate[]; total: number }>;
  findByIdWithRelations(id: number): Promise<StudentSectionCertificate | null>;
  createWithSequentialNumber(
    input: CreateCertificateRecordInput
  ): Promise<StudentSectionCertificate>;
  ensureCertificateNumber(id: number, year: number): Promise<string>;
  markGenerated(input: UpdateGeneratedCertificateInput): Promise<StudentSectionCertificate>;
  markEmailSent(id: number, sentAt: Date): Promise<void>;
}

