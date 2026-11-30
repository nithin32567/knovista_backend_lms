import { StudentExtensionDecision, StudentExtensionListItem, StudentExtensionRequest, StudentExtensionStatus } from '../entities/StudentExtensionRequest';

export type StudentExtensionScope =
  | { type: 'all' }
  | { type: 'student'; studentId: number }
  | { type: 'batchStaff'; staffId: number; assignment: 'tutor' | 'qualityAnalyst' | 'placementOfficer' }
  | { type: 'studentCreator'; staffId: number };

export interface StudentExtensionFilters {
  student_id?: number | undefined;
  batch_id?: number | undefined;
  status?: StudentExtensionStatus | undefined;
}

export type StudentExtensionStatusSummary = Record<StudentExtensionStatus, {
  count: number;
  recent: StudentExtensionRequest[];
}>;

export interface IStudentExtensionRequestRepository {
  submit(studentId: number, batchId: number, today: Date): Promise<{ request: StudentExtensionRequest; created: boolean }>;
  list(scope: StudentExtensionScope, filters: StudentExtensionFilters): Promise<StudentExtensionListItem[]>;
  review(id: number, staffId: number, scope: StudentExtensionScope, decision: StudentExtensionDecision): Promise<StudentExtensionRequest | null>;
  summarize(scope: StudentExtensionScope): Promise<StudentExtensionStatusSummary>;
}
