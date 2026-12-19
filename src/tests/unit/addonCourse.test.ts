import { describe, it, expect, vi } from 'vitest';
import { AddonCourse } from '../../modules/addon-course/domain/entities/AddonCourse';
import { AddonCourseVideo, resolveAddonStorageUrl } from '../../modules/addon-course/domain/entities/AddonCourseVideo';
import { CompleteAddonCourseVideoUseCase } from '../../modules/addon-course/application/use-cases/CompleteAddonCourseVideoUseCase';
import { UpdateAddonCourseUseCase } from '../../modules/addon-course/application/use-cases/UpdateAddonCourseUseCase';
import { IAddonCourseRepository } from '../../modules/addon-course/domain/repositories/IAddonCourseRepository';
import { ForbiddenError } from '../../shared/errors/ForbiddenError';
import { ValidationError } from '../../shared/errors/ValidationError';
import { NotFoundError } from '../../shared/errors/NotFoundError';

describe('AddonCourse Unit Tests', () => {
  it('resolves storage URLs for relative, /storage/, and full HTTP paths', () => {
    expect(resolveAddonStorageUrl(null)).toBeNull();
    expect(resolveAddonStorageUrl('https://cdn.example.com/img.png')).toBe(
      'https://cdn.example.com/img.png'
    );
    expect(resolveAddonStorageUrl('addon_courses/icons/test.png')).toMatch(
      /\/storage\/addon_courses\/icons\/test\.png$/
    );
    expect(resolveAddonStorageUrl('/storage/addon_courses/icons/test.png')).toMatch(
      /\/storage\/addon_courses\/icons\/test\.png$/
    );
  });

  it('serializes AddonCourse and AddonCourseVideo response objects cleanly', () => {
    const video = new AddonCourseVideo({
      id: 10,
      addonCourseId: 1,
      title: 'Intro',
      description: 'Welcome',
      dyntubeVideoId: 'dt_123',
      thumbnail: 'addon_courses/video_thumbnails/thumb.png',
      duration: 120,
      priority: 0,
      status: 'Active',
      createdBy: 1,
      updatedBy: 1,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    });

    const course = new AddonCourse({
      id: 1,
      name: 'React Bootcamp',
      description: 'Learn React',
      icon: 'addon_courses/icons/react.png',
      coverImage: null,
      status: 'Active',
      createdBy: 1,
      updatedBy: 1,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      videos: [video],
      videosCount: 1,
    });

    const json = course.toResponseObject();
    expect(json.videos_count).toBe(1);
    expect(json.icon_url).toMatch(/\/storage\/addon_courses\/icons\/react\.png$/);
    expect(json.cover_image_url).toBeNull();
    expect(json.videos?.[0]?.thumbnail_url).toMatch(
      /\/storage\/addon_courses\/video_thumbnails\/thumb\.png$/
    );
  });

  it('blocks a student from completing a video for another student', async () => {
    const repo = {} as IAddonCourseRepository;
    const useCase = new CompleteAddonCourseVideoUseCase(repo);

    await expect(
      useCase.execute(
        { student_id: 99, addon_course_id: 1, addon_course_video_id: 2 },
        { id: 10, type: 'student' }
      )
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it('rejects UpdateAddonCourseUseCase when a video id does not belong to the course', async () => {
    const course = new AddonCourse({
      id: 5,
      name: 'Node.js',
      description: null,
      icon: null,
      coverImage: null,
      status: 'Active',
      createdBy: 1,
      updatedBy: 1,
      createdAt: null,
      updatedAt: null,
    });

    const repo = {
      findById: vi.fn().mockResolvedValue(course),
      countValidVideoIdsForCourse: vi.fn().mockResolvedValue(0),
    } as unknown as IAddonCourseRepository;

    const useCase = new UpdateAddonCourseUseCase(repo);

    await expect(
      useCase.execute(
        5,
        {
          videos: [
            {
              id: 999,
              title: 'Foreign video',
              dyntube_video_id: 'dt_999',
              status: 'Active',
            },
          ],
        },
        1,
        {}
      )
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('throws NotFoundError when course does not exist on update', async () => {
    const repo = {
      findById: vi.fn().mockResolvedValue(null),
    } as unknown as IAddonCourseRepository;

    const useCase = new UpdateAddonCourseUseCase(repo);
    await expect(useCase.execute(404, { name: 'Missing' }, 1, {})).rejects.toBeInstanceOf(
      NotFoundError
    );
  });
});

