export interface CertificateTypeProps {
  id: number;
  name: string;
  status: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export class CertificateType {
  constructor(private readonly props: CertificateTypeProps) {}

  get id(): number {
    return this.props.id;
  }

  get name(): string {
    return this.props.name;
  }

  get status(): string {
    return this.props.status;
  }

  get createdAt(): Date | null {
    return this.props.createdAt;
  }

  get updatedAt(): Date | null {
    return this.props.updatedAt;
  }

  toResponseObject() {
    return {
      id: this.id,
      name: this.name,
      status: this.status,
      created_at: this.createdAt ? this.createdAt.toISOString() : null,
      updated_at: this.updatedAt ? this.updatedAt.toISOString() : null,
    };
  }
}

export interface CertificateStudentSummary {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  mobileNo: string;
  gender: string | null;
  loginStatus: boolean;
}

export interface CertificateTypeSummary {
  id: number;
  name: string;
}

export interface CertificateBatchSummary {
  id: number;
  name: string;
  placementOfficerId: number | null;
  tutorId: number | null;
}

export interface CertificateSectionSummary {
  id: number;
  name: string;
  position: string | null;
}

export interface CertificateProgramSummary {
  id: number;
  name: string;
}

export interface StudentSectionCertificateProps {
  id: number;
  studentSectionId: number;
  certificateTypeId: number;
  certificateNumber: string | null;
  startDate: Date | null;
  endDate: Date | null;
  isPlacementNeeded: boolean;
  certificateFilePath: string | null;
  emailSentAt: Date | null;
  status: string;
  createdBy: number | null;
  updatedBy: number | null;
  createdAt: Date | null;
  updatedAt: Date | null;
  student: CertificateStudentSummary | null;
  certificateType: CertificateTypeSummary | null;
  batch: CertificateBatchSummary | null;
  section: CertificateSectionSummary | null;
  program: CertificateProgramSummary | null;
}

export class StudentSectionCertificate {
  constructor(private readonly props: StudentSectionCertificateProps) {}

  get id(): number {
    return this.props.id;
  }

  get studentSectionId(): number {
    return this.props.studentSectionId;
  }

  get certificateTypeId(): number {
    return this.props.certificateTypeId;
  }

  get certificateNumber(): string | null {
    return this.props.certificateNumber;
  }

  get startDate(): Date | null {
    return this.props.startDate;
  }

  get endDate(): Date | null {
    return this.props.endDate;
  }

  get isPlacementNeeded(): boolean {
    return this.props.isPlacementNeeded;
  }

  get certificateFilePath(): string | null {
    return this.props.certificateFilePath;
  }

  get emailSentAt(): Date | null {
    return this.props.emailSentAt;
  }

  get status(): string {
    return this.props.status;
  }

  get createdBy(): number | null {
    return this.props.createdBy;
  }

  get updatedBy(): number | null {
    return this.props.updatedBy;
  }

  get createdAt(): Date | null {
    return this.props.createdAt;
  }

  get updatedAt(): Date | null {
    return this.props.updatedAt;
  }

  get student(): CertificateStudentSummary | null {
    return this.props.student;
  }

  get certificateType(): CertificateTypeSummary | null {
    return this.props.certificateType;
  }

  get batch(): CertificateBatchSummary | null {
    return this.props.batch;
  }

  get section(): CertificateSectionSummary | null {
    return this.props.section;
  }

  get program(): CertificateProgramSummary | null {
    return this.props.program;
  }

  toListResponseObject(fileUrl: string | null) {
    return {
      id: this.id,
      student_section_id: this.studentSectionId,
      certificate_number: this.certificateNumber,
      student: this.student
        ? {
            id: this.student.id,
            first_name: this.student.firstName,
            last_name: this.student.lastName,
            email: this.student.email,
            mobile_no: this.student.mobileNo,
            login_status: this.student.loginStatus,
          }
        : null,
      certificate_type: this.certificateType
        ? {
            id: this.certificateType.id,
            name: this.certificateType.name,
          }
        : null,
      batch: this.batch
        ? {
            id: this.batch.id,
            name: this.batch.name,
          }
        : null,
      section: this.section
        ? {
            id: this.section.id,
            name: this.section.name,
          }
        : null,
      program: this.program
        ? {
            id: this.program.id,
            name: this.program.name,
          }
        : null,
      start_date: this.startDate ? this.startDate.toISOString().split('T')[0] ?? null : null,
      end_date: this.endDate ? this.endDate.toISOString().split('T')[0] ?? null : null,
      is_placement_needed: this.isPlacementNeeded,
      certificate_file_path: fileUrl,
      status: this.status,
      created_by: this.createdBy,
      updated_by: this.updatedBy,
      created_at: this.createdAt ? this.createdAt.toISOString() : null,
      updated_at: this.updatedAt ? this.updatedAt.toISOString() : null,
    };
  }

  toCreatedResponseObject() {
    return {
      id: this.id,
      student_section_id: this.studentSectionId,
      certificate_type_id: this.certificateTypeId,
      certificate_number: this.certificateNumber,
      start_date: this.startDate ? this.startDate.toISOString().split('T')[0] ?? null : null,
      end_date: this.endDate ? this.endDate.toISOString().split('T')[0] ?? null : null,
      is_placement_needed: this.isPlacementNeeded,
      certificate_file_path: this.certificateFilePath,
      status: this.status,
      created_by: this.createdBy,
      updated_by: this.updatedBy,
      created_at: this.createdAt ? this.createdAt.toISOString() : null,
      updated_at: this.updatedAt ? this.updatedAt.toISOString() : null,
    };
  }
}

