import { AppError } from '../../../../../shared/errors/AppError';
import { NotFoundError } from '../../../../../shared/errors/NotFoundError';
import { SavePlacementFeedbackInput } from '../../dto/PlacementFeedbackDTO';
import { IPlacementFeedbackRepository } from '../../../domain/repositories/IPlacementFeedbackRepository';
import { PlacementAccessPolicy, PlacementActor } from '../../services/PlacementAccessPolicy';

export interface SavePlacementFeedbackResult {
  placement_id: number;
  feedback_id: number;
}

export class SavePlacementFeedbackUseCase {
  constructor(
    private readonly repository: IPlacementFeedbackRepository,
    private readonly accessPolicy: PlacementAccessPolicy
  ) {}

  async execute(
    actor: PlacementActor,
    input: SavePlacementFeedbackInput
  ): Promise<SavePlacementFeedbackResult> {
    await this.accessPolicy.requirePermission(actor, 'placement.edit');

    const placementType = await this.repository.findPlacementTypeById(input.placement_type_id);
    if (!placementType) {
      throw new NotFoundError('Placement type not found');
    }

    const relation = await this.repository.findStudentSectionForStudent(
      input.student_section_id,
      input.student_id
    );

    if (!relation.studentExists || !relation.sectionExists) {
      throw new NotFoundError('Student or student section not found');
    }

    if (!relation.valid) {
      throw new AppError(
        'Invalid student-section relationship',
        422,
        'INVALID_STUDENT_SECTION'
      );
    }

    const placement = await this.repository.findOrCreateSectionPlacement(
      input.student_id,
      input.student_section_id,
      input.placement_type_id,
      actor.id
    );

    const feedback = await this.repository.createFeedback(
      input.student_id,
      placement.id,
      input.feedback ?? null
    );

    return {
      placement_id: placement.id,
      feedback_id: feedback.id,
    };
  }
}

