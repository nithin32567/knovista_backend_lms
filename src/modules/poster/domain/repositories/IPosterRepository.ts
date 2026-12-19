import { Poster } from '../entities/Poster';

export interface ListPostersFilter {
  status?: 'active' | 'inactive' | undefined;
}

export interface CreatePosterData {
  title: string;
  startDate: Date | null;
  endDate: Date | null;
  image: string | null;
  status: 'active' | 'inactive';
  createdBy: number;
}

export interface UpdatePosterData {
  title?: string;
  startDate?: Date | null;
  endDate?: Date | null;
  image?: string | null;
  status?: 'active' | 'inactive';
  updatedBy: number;
}

export interface IPosterRepository {
  findAll(filter: ListPostersFilter): Promise<Poster[]>;
  findById(id: number): Promise<Poster | null>;
  create(data: CreatePosterData): Promise<Poster>;
  update(id: number, data: UpdatePosterData): Promise<Poster>;
  softDelete(id: number, updatedBy: number): Promise<void>;
}

