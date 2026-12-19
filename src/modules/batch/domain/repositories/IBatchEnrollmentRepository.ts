import { BatchCatalogScope } from './IBatchRepository';

export type AssignmentEnrollmentStatus = 'Active' | 'Inactive' | 'Completed';

export interface AssignStudentToBatchCommand {
  studentId: number;
  sectionId: number;
  batchId: number;
  expectedStartDate: Date | null;
  expectedEndDate: Date | null;
  status: AssignmentEnrollmentStatus;
  actorId: number;
}

export interface EnrollmentRecord {
  id: number;
  studentId: number;
  sectionId: number;
  batchId: number;
  expectedStartDate: Date | null;
  expectedEndDate: Date | null;
  actualStartDate: Date | null;
  actualEndDate: Date | null;
  status: string;
  progressPercent: number;
  selfPlaced: string | null;
  createdBy: number;
  updatedBy: number;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface OnboardingStaffContact {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
}

export interface EnrollmentOnboardingContext {
  studentSectionId: number;
  status: string;
  isDemoSection: boolean;
  expectedStartDate: Date | null;
  expectedEndDate: Date | null;
  createdAt: Date | null;
  student: {
    id: number;
    firstName: string;
    lastName: string;
    email: string;
    mobileNo: string;
    dateOfBirth: Date | null;
    qualification: string | null;
    address: string | null;
  };
  section: {
    id: number;
    name: string;
    code: string | null;
    duration: string | null;
    durationInMonths: number | null;
  };
  batch: {
    id: number;
    name: string;
    startDate: Date | null;
    tutor: OnboardingStaffContact | null;
    qualityAnalyst: OnboardingStaffContact | null;
    placementOfficer: OnboardingStaffContact | null;
  };
}

export interface AssignStudentToBatchResult {
  enrollment: EnrollmentRecord;
  onboarding: EnrollmentOnboardingContext;
}

export interface SectionStudentItem {
  studentSectionId: number;
  studentId: number | null;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  mobileNo: string | null;
  profilePic: string | null;
  studentStatus: string | null;
  batchId: number;
  studentSectionStatus: string;
  expectedStartDate: Date | null;
  expectedEndDate: Date | null;
  actualStartDate: Date | null;
  actualEndDate: Date | null;
}

export interface UpdateExpectedEndDateResult {
  studentSectionId: number;
  expectedEndDate: Date | null;
}

export interface StudentMentorContact {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  mobileNo: string | null;
  profilePic: string | null;
}

export interface StudentSectionBatchItem {
  studentSectionId: number;
  batchId: number;
  batchName: string | null;
  expectedStartDate: Date | null;
  expectedEndDate: Date | null;
  actualStartDate: Date | null;
  actualEndDate: Date | null;
  status: string;
}

export interface StudentSectionMentorsGroup {
  sectionId: number;
  sectionName: string | null;
  sectionCode: string | null;
  batches: StudentSectionBatchItem[];
  mentors: {
    personalMentor: StudentMentorContact[];
    qualityAnalyst: StudentMentorContact[];
    placementOfficer: StudentMentorContact[];
  };
}

export interface MarkSelfPlacedResult {
  studentId: number;
  selfPlaced: 'yes' | 'no';
  updatedCount: number;
}

export interface IBatchEnrollmentRepository {
  assignToBatch(command: AssignStudentToBatchCommand): Promise<AssignStudentToBatchResult>;
  removeFromBatch(batchId: number, studentId: number, actorId: number): Promise<boolean>;
  listStudentsBySection(sectionId: number, scope: BatchCatalogScope): Promise<SectionStudentItem[]>;
  updateExpectedEndDate(studentSectionId: number, expectedEndDate: Date, actorId: number): Promise<UpdateExpectedEndDateResult>;
  findStudentMentors(studentId: number, scope: BatchCatalogScope | null): Promise<StudentSectionMentorsGroup[]>;
  markSelfPlaced(
    studentId: number,
    selfPlaced: 'yes' | 'no',
    actorId: number,
    studentSectionId?: number | undefined,
  ): Promise<MarkSelfPlacedResult>;
}

