export const STUDENT_EXTENSION_STATUSES = ['new', 'accepted', 'rejected', 'completed'] as const;

export type StudentExtensionStatus = typeof STUDENT_EXTENSION_STATUSES[number];
export type StudentExtensionDecision = Exclude<StudentExtensionStatus, 'new'>;

export interface StudentExtensionRequest {
  id: number;
  student_id: number;
  batch_id: number;
  status: string;
  updated_by: number | null;
  created_at: Date | null;
  updated_at: Date | null;
}

export interface StudentExtensionListItem extends StudentExtensionRequest {
  student: {
    id: number;
    first_name: string;
    last_name: string;
    email: string;
    mobile_no: string | null;
  } | null;
  batch: { id: number; name: string } | null;
}

export function canReviewStudentExtension(current: string, decision: StudentExtensionDecision): boolean {
  return (current === 'new' && decision !== 'completed') || (current === 'accepted' && decision === 'completed');
}
