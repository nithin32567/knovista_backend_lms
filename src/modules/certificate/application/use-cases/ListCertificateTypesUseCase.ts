import { ICertificateRepository } from '../../domain/repositories/ICertificateRepository';

export class ListCertificateTypesUseCase {
  constructor(private readonly certificateRepo: ICertificateRepository) {}

  async execute(status?: string) {
    const types = await this.certificateRepo.listTypes(status);
    return types.map((t) => t.toResponseObject());
  }
}

