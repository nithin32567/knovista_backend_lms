import { describe, it, expect, vi } from 'vitest';
import { Poster, resolvePosterImageUrl } from '../../modules/poster/domain/entities/Poster';
import { IPosterRepository } from '../../modules/poster/domain/repositories/IPosterRepository';
import { IPosterFileStorage } from '../../modules/poster/application/ports/IPosterFileStorage';
import {
  CreatePosterSchema,
  ListPostersQuerySchema,
  PosterIdParamSchema,
  UpdatePosterSchema,
  parseUtcCalendarDate,
} from '../../modules/poster/application/dto/PosterDTO';
import { ListPostersUseCase } from '../../modules/poster/application/use-cases/ListPostersUseCase';
import { CreatePosterUseCase } from '../../modules/poster/application/use-cases/CreatePosterUseCase';
import { UpdatePosterUseCase } from '../../modules/poster/application/use-cases/UpdatePosterUseCase';
import { DeletePosterUseCase } from '../../modules/poster/application/use-cases/DeletePosterUseCase';
import { NotFoundError } from '../../shared/errors/NotFoundError';
import { ValidationError } from '../../shared/errors/ValidationError';

function createDummyPoster(overrides: Partial<{
  id: number;
  title: string;
  startDate: Date | null;
  endDate: Date | null;
  image: string | null;
  status: string;
}> = {}): Poster {
  return new Poster({
    id: overrides.id ?? 1,
    title: overrides.title ?? 'Winter Bootcamp',
    startDate: overrides.startDate !== undefined ? overrides.startDate : new Date('2026-12-01T00:00:00.000Z'),
    endDate: overrides.endDate !== undefined ? overrides.endDate : new Date('2026-12-31T00:00:00.000Z'),
    image: overrides.image !== undefined ? overrides.image : 'posters/banner-1.png',
    status: overrides.status ?? 'active',
    createdBy: 1,
    updatedBy: 1,
    createdAt: new Date('2026-12-01T10:00:00.000Z'),
    updatedAt: new Date('2026-12-01T10:00:00.000Z'),
  });
}

function createMockRepo(overrides: Partial<IPosterRepository> = {}): IPosterRepository {
  return {
    findAll: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    softDelete: vi.fn(),
    ...overrides,
  };
}

describe('Poster Module Unit Tests', () => {
  describe('Entity & URL formatting', () => {
    it('resolves poster image URLs cleanly from relative and legacy paths', () => {
      expect(resolvePosterImageUrl(null, 'http://localhost:8000')).toBeNull();
      expect(resolvePosterImageUrl('posters/abc.png', 'http://localhost:8000/')).toBe(
        'http://localhost:8000/storage/posters/abc.png'
      );
      expect(resolvePosterImageUrl('public/posters/abc.png', 'http://localhost:8000')).toBe(
        'http://localhost:8000/storage/posters/abc.png'
      );
      expect(resolvePosterImageUrl('/storage/posters/abc.png', 'http://localhost:8000')).toBe(
        'http://localhost:8000/storage/posters/abc.png'
      );
      expect(resolvePosterImageUrl('https://cdn.example.com/p.png', 'http://localhost:8000')).toBe(
        'https://cdn.example.com/p.png'
      );
    });

    it('formats response object with ISO dates and resolved image URL', () => {
      const poster = createDummyPoster();
      const response = poster.toResponseObject('http://localhost:8000');

      expect(response).toEqual({
        id: 1,
        title: 'Winter Bootcamp',
        start_date: '2026-12-01T00:00:00.000Z',
        end_date: '2026-12-31T00:00:00.000Z',
        image: 'http://localhost:8000/storage/posters/banner-1.png',
        status: 'active',
        created_by: 1,
        updated_by: 1,
        created_at: '2026-12-01T10:00:00.000Z',
        updated_at: '2026-12-01T10:00:00.000Z',
      });
    });
  });

  describe('Zod DTO Schemas', () => {
    it('validates calendar dates and rejects invalid ones', () => {
      expect(parseUtcCalendarDate('2026-12-17')?.toISOString()).toBe('2026-12-17T00:00:00.000Z');
      expect(parseUtcCalendarDate('2026-02-30')).toBeNull();
      expect(parseUtcCalendarDate('not-a-date')).toBeNull();
    });

    it('rejects create payload when end_date precedes start_date', () => {
      const result = CreatePosterSchema.safeParse({
        title: 'Invalid Window',
        start_date: '2026-12-20',
        end_date: '2026-12-10',
      });

      expect(result.success).toBe(false);
    });

    it('defaults status to active on create and normalizes status query', () => {
      const createParsed = CreatePosterSchema.parse({ title: 'Promo' });
      expect(createParsed.status).toBe('active');
      expect(createParsed.start_date).toBeNull();
      expect(createParsed.end_date).toBeNull();

      const queryParsed = ListPostersQuerySchema.parse({ status: 'INACTIVE' });
      expect(queryParsed.status).toBe('inactive');

      expect(PosterIdParamSchema.safeParse({ id: '42' }).success).toBe(true);
      expect(PosterIdParamSchema.safeParse({ id: '0' }).success).toBe(false);
      expect(UpdatePosterSchema.safeParse({ title: 'Updated' }).success).toBe(true);
    });
  });

  describe('Use Cases', () => {
    it('ListPostersUseCase passes status filter to repository', async () => {
      const items = [createDummyPoster()];
      const repo = createMockRepo({
        findAll: vi.fn().mockResolvedValue(items),
      });

      const useCase = new ListPostersUseCase(repo);
      const result = await useCase.execute({ status: 'active' });

      expect(repo.findAll).toHaveBeenCalledWith({ status: 'active' });
      expect(result).toHaveLength(1);
    });

    it('CreatePosterUseCase parses dates and persists poster', async () => {
      const created = createDummyPoster();
      const repo = createMockRepo({
        create: vi.fn().mockResolvedValue(created),
      });

      const useCase = new CreatePosterUseCase(repo);
      const result = await useCase.execute(
        {
          title: 'Winter Bootcamp',
          start_date: '2026-12-01',
          end_date: '2026-12-31',
          status: 'active',
        },
        7,
        'posters/banner-1.png'
      );

      expect(repo.create).toHaveBeenCalledWith({
        title: 'Winter Bootcamp',
        startDate: new Date('2026-12-01T00:00:00.000Z'),
        endDate: new Date('2026-12-31T00:00:00.000Z'),
        image: 'posters/banner-1.png',
        status: 'active',
        createdBy: 7,
      });
      expect(result.id).toBe(1);
    });

    it('UpdatePosterUseCase replaces image and deletes previous image file', async () => {
      const existing = createDummyPoster({ image: 'posters/old.png' });
      const updated = createDummyPoster({ title: 'Updated', image: 'posters/new.png' });
      const repo = createMockRepo({
        findById: vi.fn().mockResolvedValue(existing),
        update: vi.fn().mockResolvedValue(updated),
      });
      const fileStorage: IPosterFileStorage = {
        deleteFile: vi.fn().mockResolvedValue(undefined),
      };

      const useCase = new UpdatePosterUseCase(repo, fileStorage);
      const result = await useCase.execute(1, { title: 'Updated' }, 9, 'posters/new.png');

      expect(repo.update).toHaveBeenCalledWith(1, {
        title: 'Updated',
        image: 'posters/new.png',
        updatedBy: 9,
      });
      expect(fileStorage.deleteFile).toHaveBeenCalledWith('posters/old.png');
      expect(result.title).toBe('Updated');
    });

    it('UpdatePosterUseCase throws ValidationError when updated end_date precedes existing start_date', async () => {
      const existing = createDummyPoster({
        startDate: new Date('2026-12-15T00:00:00.000Z'),
        endDate: new Date('2026-12-25T00:00:00.000Z'),
      });
      const repo = createMockRepo({
        findById: vi.fn().mockResolvedValue(existing),
      });
      const fileStorage: IPosterFileStorage = {
        deleteFile: vi.fn(),
      };

      const useCase = new UpdatePosterUseCase(repo, fileStorage);

      await expect(
        useCase.execute(1, { end_date: '2026-12-10' }, 9, null)
      ).rejects.toThrow(ValidationError);
      expect(repo.update).not.toHaveBeenCalled();
    });

    it('DeletePosterUseCase throws NotFoundError for missing or deleted poster and soft-deletes active poster', async () => {
      const repo = createMockRepo({
        findById: vi
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce(createDummyPoster({ status: 'deleted' }))
          .mockResolvedValueOnce(createDummyPoster({ status: 'active' })),
        softDelete: vi.fn().mockResolvedValue(undefined),
      });

      const useCase = new DeletePosterUseCase(repo);

      await expect(useCase.execute(999, 5)).rejects.toThrow(NotFoundError);
      await expect(useCase.execute(1, 5)).rejects.toThrow(NotFoundError);

      await useCase.execute(1, 5);
      expect(repo.softDelete).toHaveBeenCalledWith(1, 5);
    });
  });
});

