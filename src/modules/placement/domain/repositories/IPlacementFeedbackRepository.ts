import {
  PlacementOfficerStudentItem,
  PlacementType,
  StudentSectionPlacement,
  StudentSectionPlacementFeedback,
} from '../entities/PlacementFeedback';

export interface StudentSectionDates {
  id: number;
  studentId: number;
  expectedStartDate: Date | null;
}

export interface PlacementEmailContext {
  placementId: number;
  studentId: number;
  studentFirstName: string;
  studentLastName: string;
  studentEmail: string;
  placementTypeName: string;
  sendEmailEnabled: boolean;
  sectionName: string | null;
}

export interface PlacementOfficerStudentFilter {
  placementOfficerId: number;
  qualityAnalystId?: number | undefined;
  batchId?: number | undefined;
}

export interface IPlacementFeedbackRepository {
  listPlacementTypes(status?: string | undefined): Promise<PlacementType[]>;
  findPlacementTypeById(id: number): Promise<PlacementType | null>;
  findStudentSectionForStudent(
    studentSectionId: number,
    studentId: number
  ): Promise<{ valid: boolean; studentExists: boolean; sectionExists: boolean }>;
  findStudentSectionById(studentSectionId: number): Promise<StudentSectionDates | null>;
  findOrCreateSectionPlacement(
    studentId: number,
    studentSectionId: number,
    placementTypeId: number,
    createdBy: number
  ): Promise<StudentSectionPlacement>;
  createFeedback(
    studentId: number,
    placementId: number,
    feedback: string | null
  ): Promise<StudentSectionPlacementFeedback>;
  listPlacementsForStudentSection(studentSectionId: number): Promise<StudentSectionPlacement[]>;
  listFeedbacksForPlacementIds(placementIds: number[]): Promise<StudentSectionPlacementFeedback[]>;
  findFeedbackById(feedbackId: number): Promise<StudentSectionPlacementFeedback | null>;
  deleteFeedbackById(feedbackId: number): Promise<void>;
  findPlacementEmailContext(placementId: number): Promise<PlacementEmailContext | null>;
  markPlacementEmailSent(placementId: number, sentAt: Date): Promise<void>;
  institutionUserExists(userId: number): Promise<boolean>;
  batchExists(batchId: number): Promise<boolean>;
  listPlacementOfficerStudents(
    filter: PlacementOfficerStudentFilter
  ): Promise<PlacementOfficerStudentItem[]>;
}

