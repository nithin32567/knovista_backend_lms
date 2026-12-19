import { NotFoundError } from '../../../../../shared/errors/NotFoundError';
import { IPlacementFeedbackRepository } from '../../../domain/repositories/IPlacementFeedbackRepository';
import { PlacementAccessPolicy, PlacementActor } from '../../services/PlacementAccessPolicy';

function formatDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function addCalendarMonths(date: Date, months: number): Date {
  const result = new Date(date.getTime());
  const originalDay = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const daysInTargetMonth = new Date(
    Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)
  ).getUTCDate();
  result.setUTCDate(Math.min(originalDay, daysInTargetMonth));
  return result;
}

function formatDateTime(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}`;
}

export interface SerializedPlacementFeedbackEntry {
  feedback_id: number;
  student_id: number;
  feedback: string | null;
  created_at: string;
}

export interface SerializedPlacementTypeFeedbackGroup {
  placement_id: number | null;
  placement_type_id: number;
  placement_type_name: string;
  send_email: boolean;
  email_sent_at: string | null;
  status: string;
  feedbacks: SerializedPlacementFeedbackEntry[];
}

export interface ListPlacementFeedbacksResult {
  from_date: string | null;
  to_date: string | null;
  placement_feedbacks: SerializedPlacementTypeFeedbackGroup[];
}

export class ListPlacementFeedbacksUseCase {
  constructor(
    private readonly repository: IPlacementFeedbackRepository,
    private readonly accessPolicy: PlacementAccessPolicy
  ) {}

  async execute(
    actor: PlacementActor,
    studentSectionId: number
  ): Promise<ListPlacementFeedbacksResult> {
    await this.accessPolicy.requirePermission(actor, 'placement.view');

    const studentSection = await this.repository.findStudentSectionById(studentSectionId);
    if (!studentSection) {
      throw new NotFoundError('Student section not found');
    }

    const fromDate = studentSection.expectedStartDate
      ? formatDateOnly(studentSection.expectedStartDate)
      : null;
    const toDate = studentSection.expectedStartDate
      ? formatDateOnly(addCalendarMonths(studentSection.expectedStartDate, 2))
      : null;

    const placementTypes = await this.repository.listPlacementTypes();
    const placements = await this.repository.listPlacementsForStudentSection(studentSectionId);
    const placementIds = placements.map((p) => p.id);

    const allFeedbacks =
      placementIds.length > 0
        ? await this.repository.listFeedbacksForPlacementIds(placementIds)
        : [];

    const placementByType = new Map(placements.map((p) => [p.placementTypeId, p]));
    const feedbacksByPlacement = new Map<number, SerializedPlacementFeedbackEntry[]>();

    for (const fb of allFeedbacks) {
      const list = feedbacksByPlacement.get(fb.placementId) ?? [];
      list.push({
        feedback_id: fb.id,
        student_id: fb.studentId,
        feedback: fb.feedback,
        created_at: formatDateTime(fb.createdAt),
      });
      feedbacksByPlacement.set(fb.placementId, list);
    }

    const grouped: SerializedPlacementTypeFeedbackGroup[] = placementTypes.map((type) => {
      const placement = placementByType.get(type.id);
      const placementId = placement ? placement.id : null;
      return {
        placement_id: placementId,
        placement_type_id: type.id,
        placement_type_name: type.name,
        send_email: type.sendEmail,
        email_sent_at: placement?.emailSentAt ? formatDateTime(placement.emailSentAt) : null,
        status: type.status,
        feedbacks: placementId !== null ? (feedbacksByPlacement.get(placementId) ?? []) : [],
      };
    });

    return {
      from_date: fromDate,
      to_date: toDate,
      placement_feedbacks: grouped,
    };
  }
}

