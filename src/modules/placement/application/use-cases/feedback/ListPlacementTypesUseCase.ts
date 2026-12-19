import { IPlacementFeedbackRepository } from '../../../domain/repositories/IPlacementFeedbackRepository';
import { PlacementAccessPolicy, PlacementActor } from '../../services/PlacementAccessPolicy';

export interface SerializedPlacementType {
  id: number;
  name: string;
  send_email: boolean;
  status: string;
  created_at: string | null;
  updated_at: string | null;
}

export class ListPlacementTypesUseCase {
  constructor(
    private readonly repository: IPlacementFeedbackRepository,
    private readonly accessPolicy: PlacementAccessPolicy
  ) {}

  async execute(
    actor: PlacementActor,
    status?: string | undefined
  ): Promise<SerializedPlacementType[]> {
    await this.accessPolicy.requirePermission(actor, 'placement.view');

    const types = await this.repository.listPlacementTypes(status);
    return types.map((t) => ({
      id: t.id,
      name: t.name,
      send_email: t.sendEmail,
      status: t.status,
      created_at: t.createdAt ? t.createdAt.toISOString() : null,
      updated_at: t.updatedAt ? t.updatedAt.toISOString() : null,
    }));
  }
}

