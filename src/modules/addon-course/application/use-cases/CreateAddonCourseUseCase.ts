import { IAddonCourseRepository } from '../../domain/repositories/IAddonCourseRepository';
import { CreateAddonCourseInput } from '../dto/AddonCourseDTO';

export interface CreateAddonCourseFiles {
  iconPath?: string | null | undefined;
  coverImagePath?: string | null | undefined;
}

export class CreateAddonCourseUseCase {
  constructor(private readonly addonCourseRepo: IAddonCourseRepository) {}

  async execute(input: CreateAddonCourseInput, userId: number, files: CreateAddonCourseFiles) {
    const course = await this.addonCourseRepo.create({
      name: input.name,
      description: input.description ?? null,
      icon: files.iconPath ?? null,
      coverImage: files.coverImagePath ?? null,
      status: input.status,
      createdBy: userId,
      updatedBy: userId,
    });

    return course.toResponseObject();
  }
}

