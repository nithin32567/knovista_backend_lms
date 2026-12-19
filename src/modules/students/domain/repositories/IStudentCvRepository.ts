export interface StudentCvDetailsFilter {
  certificateStatus?: string | undefined;
  cv?: 'null' | 'not_null' | undefined;
  hasCv?: boolean | undefined;
  studentName?: string | undefined;
  email?: string | undefined;
  sectionId?: number | undefined;
  allowedStudentIds?: number[] | undefined;
}

export interface StudentCvSectionItem {
  batch: string | null;
  section: string | null;
  certificate_status: string | null;
}

export interface StudentCvDetailsItem {
  student: {
    id: number;
    first_name: string;
    last_name: string;
    email: string;
  };
  sections: StudentCvSectionItem[];
  cv_full_path: string | null;
}

export interface StudentCvRecord {
  id: number;
  cvFilePath: string | null;
}

export interface IStudentCvRepository {
  findDetails(filter: StudentCvDetailsFilter): Promise<StudentCvDetailsItem[]>;
  findStudentCvById(studentId: number): Promise<StudentCvRecord | null>;
  updateCvFilePath(studentId: number, cvFilePath: string | null): Promise<void>;
}

