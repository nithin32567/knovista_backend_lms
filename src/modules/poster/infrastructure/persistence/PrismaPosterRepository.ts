import { Prisma, PrismaClient } from '@prisma/client';
import { Poster } from '../../domain/entities/Poster';
import {
  CreatePosterData,
  IPosterRepository,
  ListPostersFilter,
  UpdatePosterData,
} from '../../domain/repositories/IPosterRepository';

type RawPoster = Prisma.postersGetPayload<Record<string, never>>;

export class PrismaPosterRepository implements IPosterRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findAll(filter: ListPostersFilter): Promise<Poster[]> {
    const where: Prisma.postersWhereInput = filter.status
      ? { status: filter.status }
      : { status: { notIn: ['deleted', 'Deleted'] } };

    const rows = await this.prisma.posters.findMany({
      where,
      orderBy: [{ start_date: 'desc' }, { id: 'desc' }],
    });

    return rows.map((row) => this.mapToDomain(row));
  }

  async findById(id: number): Promise<Poster | null> {
    const row = await this.prisma.posters.findUnique({
      where: { id: BigInt(id) },
    });

    return row ? this.mapToDomain(row) : null;
  }

  async create(data: CreatePosterData): Promise<Poster> {
    const created = await this.prisma.posters.create({
      data: {
        title: data.title,
        start_date: data.startDate,
        end_date: data.endDate,
        image: data.image,
        status: data.status,
        created_by: BigInt(data.createdBy),
        updated_by: BigInt(data.createdBy),
      },
    });

    return this.mapToDomain(created);
  }

  async update(id: number, data: UpdatePosterData): Promise<Poster> {
    const updatePayload: Prisma.postersUpdateInput = {
      updated_by: BigInt(data.updatedBy),
      updated_at: new Date(),
    };

    if (data.title !== undefined) {
      updatePayload.title = data.title;
    }
    if (data.startDate !== undefined) {
      updatePayload.start_date = data.startDate;
    }
    if (data.endDate !== undefined) {
      updatePayload.end_date = data.endDate;
    }
    if (data.image !== undefined) {
      updatePayload.image = data.image;
    }
    if (data.status !== undefined) {
      updatePayload.status = data.status;
    }

    const updated = await this.prisma.posters.update({
      where: { id: BigInt(id) },
      data: updatePayload,
    });

    return this.mapToDomain(updated);
  }

  async softDelete(id: number, updatedBy: number): Promise<void> {
    await this.prisma.posters.update({
      where: { id: BigInt(id) },
      data: {
        status: 'deleted',
        updated_by: BigInt(updatedBy),
        updated_at: new Date(),
      },
    });
  }

  private mapToDomain(raw: RawPoster): Poster {
    return new Poster({
      id: Number(raw.id),
      title: raw.title,
      startDate: raw.start_date,
      endDate: raw.end_date,
      image: raw.image,
      status: raw.status,
      createdBy: raw.created_by !== null ? Number(raw.created_by) : null,
      updatedBy: raw.updated_by !== null ? Number(raw.updated_by) : null,
      createdAt: raw.created_at,
      updatedAt: raw.updated_at,
    });
  }
}

