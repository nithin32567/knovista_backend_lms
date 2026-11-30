import { ForbiddenError } from '../../../../../shared/errors/ForbiddenError';
import { ValidationError } from '../../../../../shared/errors/ValidationError';
import { StudentExtensionScope } from '../../../domain/repositories/IStudentExtensionRequestRepository';

export function assertStudentExtensionEligibility(enrollment: { endDate: Date | null; isDemo: boolean } | null, today: Date): void {
  if (!enrollment) throw new ForbiddenError('You can only request an extension for your own enrolled batch');
  if (enrollment.isDemo) throw new ForbiddenError('Extension requests are unavailable for demo enrollments');
  if (!enrollment.endDate || enrollment.endDate >= today) {
    throw new ValidationError('You can request an extension after the enrollment end date', {
      batch_id: ['The enrollment must have an end date that has passed'],
    });
  }
}

export function studentExtensionStaffScope(staffId: number, role?: string): StudentExtensionScope | null {
  switch (role) {
    case 'Admin':
    case 'Team Lead':
      return { type: 'all' };
    case 'Tutor':
      return { type: 'batchStaff', staffId, assignment: 'tutor' };
    case 'Quality Analyst':
      return { type: 'batchStaff', staffId, assignment: 'qualityAnalyst' };
    case 'Placement Officer':
      return { type: 'batchStaff', staffId, assignment: 'placementOfficer' };
    case 'Sales Analyst':
      return { type: 'studentCreator', staffId };
    default:
      return null;
  }
}

export function studentExtensionReviewScope(staffId: number, role?: string): StudentExtensionScope | null {
  if (role === 'Admin' || role === 'Team Lead' || role === 'Tutor' || role === 'Quality Analyst') {
    return studentExtensionStaffScope(staffId, role);
  }
  return null;
}
