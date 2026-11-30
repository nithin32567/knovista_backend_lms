import { ForbiddenError } from '../../../../../shared/errors/ForbiddenError';
import { NotFoundError } from '../../../../../shared/errors/NotFoundError';
import { StudentExtensionDecision, StudentExtensionListItem, StudentExtensionRequest } from '../../../domain/entities/StudentExtensionRequest';
import { IStudentExtensionRequestRepository, StudentExtensionFilters } from '../../../domain/repositories/IStudentExtensionRequestRepository';
import { studentExtensionReviewScope, studentExtensionStaffScope } from './StudentExtensionAccessPolicy';

const enrollmentDateFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
});

export class StudentExtensionUseCases {
  constructor(private readonly repository: IStudentExtensionRequestRepository) {}

  submit(studentId: number, batchId: number): Promise<{ request: StudentExtensionRequest; created: boolean }> {
    const parts = enrollmentDateFormat.formatToParts(new Date());
    const year = Number(parts.find(({ type }) => type === 'year')?.value);
    const month = Number(parts.find(({ type }) => type === 'month')?.value);
    const day = Number(parts.find(({ type }) => type === 'day')?.value);
    return this.repository.submit(studentId, batchId, new Date(Date.UTC(year, month - 1, day)));
  }

  listForStudent(studentId: number, filters: StudentExtensionFilters): Promise<StudentExtensionListItem[]> {
    if (filters.student_id !== undefined && filters.student_id !== studentId) {
      throw new ForbiddenError('You can only view your own extension requests');
    }
    return this.repository.list({ type: 'student', studentId }, filters);
  }

  listForStaff(staffId: number, role: string | undefined, filters: StudentExtensionFilters): Promise<StudentExtensionListItem[]> {
    const scope = studentExtensionStaffScope(staffId, role);
    if (!scope) throw new ForbiddenError('You do not have permission to view extension requests');
    return this.repository.list(scope, filters);
  }

  async review(id: number, staffId: number, role: string | undefined, decision: StudentExtensionDecision): Promise<StudentExtensionRequest> {
    const scope = studentExtensionReviewScope(staffId, role);
    if (!scope) throw new ForbiddenError('You do not have permission to review extension requests');
    const extension = await this.repository.review(id, staffId, scope, decision);
    if (!extension) throw new NotFoundError('Extension request not found');
    return extension;
  }
}
