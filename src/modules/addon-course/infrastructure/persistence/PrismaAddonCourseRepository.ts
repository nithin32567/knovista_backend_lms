import { Prisma, PrismaClient } from '@prisma/client';
import {
  AddonCourseStudentProgressRow,
  CompleteVideoResult,
  CreateAddonCourseData,
  CreateVideoItemData,
  IAddonCourseRepository,
  ListAddonCourseStudentsFilter,
  ListAddonCourseVideosFilter,
  ListAddonCoursesFilter,
  ListStudentAddonCoursesFilter,
  PaginatedResult,
  StudentVideoCompletionRecord,
  UpdateAddonCourseData,
  UpdateVideoItemData,
} from '../../domain/repositories/IAddonCourseRepository';
import { AddonCourse } from '../../domain/entities/AddonCourse';
import { AddonCourseVideo } from '../../domain/entities/AddonCourseVideo';
import { StudentAddonCourse } from '../../domain/entities/StudentAddonCourse';

type RawCourse = Prisma.addon_coursesGetPayload<Record<string, never>>;
type RawVideo = Prisma.addon_course_videosGetPayload<Record<string, never>>;
type RawStudentCourse = Prisma.student_addon_coursesGetPayload<Record<string, never>>;

export class PrismaAddonCourseRepository implements IAddonCourseRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findManyForStaff(filter: ListAddonCoursesFilter): Promise<PaginatedResult<AddonCourse>> {
    const where: Prisma.addon_coursesWhereInput = {
      status: filter.status ? filter.status : { not: 'Deleted' },
    };

    if (filter.name) {
      where.name = { contains: filter.name };
    }

    const skip = (filter.page - 1) * filter.perPage;

    const [total, rows] = await Promise.all([
      this.prisma.addon_courses.count({ where }),
      this.prisma.addon_courses.findMany({
        where,
        orderBy: { created_at: 'desc' },
        skip,
        take: filter.perPage,
        include: {
          videos: {
            where: { status: { not: 'Deleted' } },
            orderBy: [{ priority: 'asc' }, { id: 'asc' }],
          },
          _count: {
            select: {
              videos: { where: { status: { not: 'Deleted' } } },
            },
          },
        },
      }),
    ]);

    const items = rows.map((row) =>
      this.mapCourse(
        row,
        row.videos.map((v) => this.mapVideo(v)),
        row._count.videos
      )
    );

    return { items, total };
  }

  async findManyActiveForStudent(
    filter: ListStudentAddonCoursesFilter
  ): Promise<PaginatedResult<AddonCourse>> {
    const where: Prisma.addon_coursesWhereInput = {
      status: 'Active',
    };

    if (filter.name) {
      where.name = { contains: filter.name };
    }

    const skip = (filter.page - 1) * filter.perPage;

    const [total, rows] = await Promise.all([
      this.prisma.addon_courses.count({ where }),
      this.prisma.addon_courses.findMany({
        where,
        orderBy: { created_at: 'desc' },
        skip,
        take: filter.perPage,
        include: {
          videos: {
            where: { status: 'Active' },
            orderBy: [{ priority: 'asc' }, { id: 'asc' }],
          },
          _count: {
            select: {
              videos: { where: { status: 'Active' } },
            },
          },
        },
      }),
    ]);

    const items = rows.map((row) =>
      this.mapCourse(
        row,
        row.videos.map((v) => this.mapVideo(v)),
        row._count.videos
      )
    );

    return { items, total };
  }

  async findById(id: number, includeDeleted = false): Promise<AddonCourse | null> {
    const row = await this.prisma.addon_courses.findFirst({
      where: {
        id: BigInt(id),
        ...(includeDeleted ? {} : { status: { not: 'Deleted' } }),
      },
      include: {
        videos: {
          where: { status: { not: 'Deleted' } },
          orderBy: [{ priority: 'asc' }, { id: 'asc' }],
        },
      },
    });

    if (!row) {
      return null;
    }

    return this.mapCourse(
      row,
      row.videos.map((v) => this.mapVideo(v))
    );
  }

  async findActiveById(id: number): Promise<AddonCourse | null> {
    const row = await this.prisma.addon_courses.findFirst({
      where: {
        id: BigInt(id),
        status: 'Active',
      },
    });

    if (!row) {
      return null;
    }

    return this.mapCourse(row);
  }

  async create(data: CreateAddonCourseData): Promise<AddonCourse> {
    const row = await this.prisma.addon_courses.create({
      data: {
        name: data.name,
        description: data.description ?? null,
        icon: data.icon ?? null,
        cover_image: data.coverImage ?? null,
        status: data.status,
        created_by: BigInt(data.createdBy),
        updated_by: BigInt(data.updatedBy),
      },
    });

    return this.mapCourse(row);
  }

  async updateWithVideos(
    courseId: number,
    data: UpdateAddonCourseData
  ): Promise<{ course: AddonCourse; removedFiles: string[] }> {
    const removedFiles: string[] = [];

    await this.prisma.$transaction(async (tx) => {
      const existing = await tx.addon_courses.findUniqueOrThrow({
        where: { id: BigInt(courseId) },
      });

      const updatePayload: Prisma.addon_coursesUpdateInput = {
        updated_by: BigInt(data.updatedBy),
      };

      if (data.name !== undefined) {
        updatePayload.name = data.name;
      }
      if (data.description !== undefined) {
        updatePayload.description = data.description;
      }
      if (data.status !== undefined) {
        updatePayload.status = data.status;
      }
      if (data.icon !== undefined) {
        if (existing.icon) {
          removedFiles.push(existing.icon);
        }
        updatePayload.icon = data.icon;
      }
      if (data.coverImage !== undefined) {
        if (existing.cover_image) {
          removedFiles.push(existing.cover_image);
        }
        updatePayload.cover_image = data.coverImage;
      }

      await tx.addon_courses.update({
        where: { id: BigInt(courseId) },
        data: updatePayload,
      });

      if (data.videos === undefined) {
        return;
      }

      const keptIds = data.videos
        .map((v) => v.id)
        .filter((id): id is number => id !== undefined)
        .map((id) => BigInt(id));

      await tx.addon_course_videos.updateMany({
        where: {
          addon_course_id: BigInt(courseId),
          status: { not: 'Deleted' },
          ...(keptIds.length > 0 ? { id: { notIn: keptIds } } : {}),
        },
        data: {
          status: 'Deleted',
          updated_by: BigInt(data.updatedBy),
        },
      });

      for (const video of data.videos) {
        if (video.id !== undefined) {
          const existingVideo = await tx.addon_course_videos.findUniqueOrThrow({
            where: { id: BigInt(video.id) },
          });

          const videoUpdate: Prisma.addon_course_videosUpdateInput = {
            title: video.title,
            description: video.description ?? null,
            dyntube_video_id: video.dyntubeVideoId,
            duration: video.duration ?? null,
            priority: video.priority,
            status: video.status,
            updated_by: BigInt(data.updatedBy),
          };

          if (video.thumbnail !== undefined) {
            if (existingVideo.thumbnail) {
              removedFiles.push(existingVideo.thumbnail);
            }
            videoUpdate.thumbnail = video.thumbnail;
          }

          await tx.addon_course_videos.update({
            where: { id: BigInt(video.id) },
            data: videoUpdate,
          });
        } else {
          await tx.addon_course_videos.create({
            data: {
              addon_course_id: BigInt(courseId),
              title: video.title,
              description: video.description ?? null,
              dyntube_video_id: video.dyntubeVideoId,
              thumbnail: video.thumbnail ?? null,
              duration: video.duration ?? null,
              priority: video.priority,
              status: video.status,
              created_by: BigInt(data.updatedBy),
              updated_by: BigInt(data.updatedBy),
            },
          });
        }
      }
    });

    const updated = await this.findById(courseId, true);
    if (!updated) {
      throw new Error('Failed to reload addon course after update');
    }

    return { course: updated, removedFiles };
  }

  async softDeleteCourse(courseId: number, userId: number): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.addon_course_videos.updateMany({
        where: {
          addon_course_id: BigInt(courseId),
          status: { not: 'Deleted' },
        },
        data: {
          status: 'Deleted',
          updated_by: BigInt(userId),
        },
      });

      await tx.addon_courses.update({
        where: { id: BigInt(courseId) },
        data: {
          status: 'Deleted',
          updated_by: BigInt(userId),
        },
      });
    });
  }

  async countValidVideoIdsForCourse(courseId: number, videoIds: number[]): Promise<number> {
    if (videoIds.length === 0) {
      return 0;
    }

    return this.prisma.addon_course_videos.count({
      where: {
        addon_course_id: BigInt(courseId),
        status: { not: 'Deleted' },
        id: { in: videoIds.map((id) => BigInt(id)) },
      },
    });
  }

  async addVideos(
    courseId: number,
    videos: CreateVideoItemData[],
    userId: number
  ): Promise<{ addedVideos: AddonCourseVideo[]; course: AddonCourse }> {
    const addedRows = await this.prisma.$transaction(async (tx) => {
      const maxResult = await tx.addon_course_videos.aggregate({
        where: {
          addon_course_id: BigInt(courseId),
          status: { not: 'Deleted' },
        },
        _max: { priority: true },
      });

      const startPriority = maxResult._max.priority === null ? 0 : maxResult._max.priority + 1;
      const created: RawVideo[] = [];

      for (let i = 0; i < videos.length; i += 1) {
        const video = videos[i];
        if (!video) {
          continue;
        }
        const row = await tx.addon_course_videos.create({
          data: {
            addon_course_id: BigInt(courseId),
            title: video.title,
            description: video.description ?? null,
            dyntube_video_id: video.dyntubeVideoId,
            thumbnail: video.thumbnail ?? null,
            duration: video.duration ?? null,
            priority: video.priority ?? startPriority + i,
            status: video.status,
            created_by: BigInt(userId),
            updated_by: BigInt(userId),
          },
        });
        created.push(row);
      }

      await tx.addon_courses.update({
        where: { id: BigInt(courseId) },
        data: { updated_by: BigInt(userId) },
      });

      return created;
    });

    const course = await this.findById(courseId);
    if (!course) {
      throw new Error('Failed to reload addon course after adding videos');
    }

    return {
      addedVideos: addedRows.map((row) => this.mapVideo(row)),
      course,
    };
  }

  async listVideos(filter: ListAddonCourseVideosFilter): Promise<PaginatedResult<AddonCourseVideo>> {
    const where: Prisma.addon_course_videosWhereInput = {
      addon_course_id: BigInt(filter.addonCourseId),
      status: filter.status ? filter.status : { not: 'Deleted' },
    };

    if (filter.title) {
      where.title = { contains: filter.title };
    }

    const skip = (filter.page - 1) * filter.perPage;

    const [total, rows] = await Promise.all([
      this.prisma.addon_course_videos.count({ where }),
      this.prisma.addon_course_videos.findMany({
        where,
        orderBy: [{ priority: 'asc' }, { id: 'asc' }],
        skip,
        take: filter.perPage,
      }),
    ]);

    return {
      items: rows.map((row) => this.mapVideo(row)),
      total,
    };
  }

  async findVideoById(courseId: number, videoId: number): Promise<AddonCourseVideo | null> {
    const row = await this.prisma.addon_course_videos.findFirst({
      where: {
        id: BigInt(videoId),
        addon_course_id: BigInt(courseId),
        status: { not: 'Deleted' },
      },
    });

    return row ? this.mapVideo(row) : null;
  }

  async findActiveVideoById(courseId: number, videoId: number): Promise<AddonCourseVideo | null> {
    const row = await this.prisma.addon_course_videos.findFirst({
      where: {
        id: BigInt(videoId),
        addon_course_id: BigInt(courseId),
        status: 'Active',
      },
    });

    return row ? this.mapVideo(row) : null;
  }

  async updateVideo(
    courseId: number,
    videoId: number,
    data: UpdateVideoItemData
  ): Promise<{ video: AddonCourseVideo; oldThumbnail: string | null }> {
    let oldThumbnail: string | null = null;

    const updatedRow = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.addon_course_videos.findUniqueOrThrow({
        where: { id: BigInt(videoId) },
      });

      const updatePayload: Prisma.addon_course_videosUpdateInput = {
        updated_by: BigInt(data.updatedBy),
      };

      if (data.title !== undefined) {
        updatePayload.title = data.title;
      }
      if (data.description !== undefined) {
        updatePayload.description = data.description;
      }
      if (data.dyntubeVideoId !== undefined) {
        updatePayload.dyntube_video_id = data.dyntubeVideoId;
      }
      if (data.duration !== undefined) {
        updatePayload.duration = data.duration;
      }
      if (data.priority !== undefined) {
        updatePayload.priority = data.priority;
      }
      if (data.status !== undefined) {
        updatePayload.status = data.status;
      }
      if (data.thumbnail !== undefined) {
        oldThumbnail = existing.thumbnail;
        updatePayload.thumbnail = data.thumbnail;
      }

      const row = await tx.addon_course_videos.update({
        where: { id: BigInt(videoId) },
        data: updatePayload,
      });

      await tx.addon_courses.update({
        where: { id: BigInt(courseId) },
        data: { updated_by: BigInt(data.updatedBy) },
      });

      return row;
    });

    return { video: this.mapVideo(updatedRow), oldThumbnail };
  }

  async softDeleteVideo(courseId: number, videoId: number, userId: number): Promise<AddonCourse> {
    await this.prisma.$transaction(async (tx) => {
      await tx.addon_course_videos.update({
        where: { id: BigInt(videoId) },
        data: {
          status: 'Deleted',
          updated_by: BigInt(userId),
        },
      });

      await tx.addon_courses.update({
        where: { id: BigInt(courseId) },
        data: { updated_by: BigInt(userId) },
      });
    });

    const course = await this.findById(courseId);
    if (!course) {
      throw new Error('Failed to reload addon course after deleting video');
    }

    return course;
  }

  async listActiveVideosByCourse(courseId: number): Promise<AddonCourseVideo[]> {
    const rows = await this.prisma.addon_course_videos.findMany({
      where: {
        addon_course_id: BigInt(courseId),
        status: 'Active',
      },
      orderBy: [{ priority: 'asc' }, { id: 'asc' }],
    });

    return rows.map((row) => this.mapVideo(row));
  }

  async countActiveVideosByCourse(courseId: number): Promise<number> {
    return this.prisma.addon_course_videos.count({
      where: {
        addon_course_id: BigInt(courseId),
        status: 'Active',
      },
    });
  }

  async findStudentCourse(studentId: number, courseId: number): Promise<StudentAddonCourse | null> {
    const row = await this.prisma.student_addon_courses.findUnique({
      where: {
        student_id_addon_course_id: {
          student_id: BigInt(studentId),
          addon_course_id: BigInt(courseId),
        },
      },
    });

    return row ? this.mapStudentCourse(row) : null;
  }

  async startOrTouchStudentCourse(
    studentId: number,
    courseId: number
  ): Promise<{ record: StudentAddonCourse; created: boolean }> {
    const now = new Date();
    const existing = await this.prisma.student_addon_courses.findUnique({
      where: {
        student_id_addon_course_id: {
          student_id: BigInt(studentId),
          addon_course_id: BigInt(courseId),
        },
      },
    });

    if (existing) {
      const updated = await this.prisma.student_addon_courses.update({
        where: { id: existing.id },
        data: { last_updated: now },
      });
      return { record: this.mapStudentCourse(updated), created: false };
    }

    const created = await this.prisma.student_addon_courses.create({
      data: {
        student_id: BigInt(studentId),
        addon_course_id: BigInt(courseId),
        start_datetime: now,
        last_updated: now,
        status: 'in_progress',
      },
    });

    return { record: this.mapStudentCourse(created), created: true };
  }

  async listStudentVideoCompletions(
    studentId: number,
    videoIds: number[]
  ): Promise<StudentVideoCompletionRecord[]> {
    if (videoIds.length === 0) {
      return [];
    }

    const rows = await this.prisma.student_addon_course_videos.findMany({
      where: {
        student_id: BigInt(studentId),
        addon_course_video_id: { in: videoIds.map((id) => BigInt(id)) },
      },
      select: {
        id: true,
        addon_course_video_id: true,
        completed_datetime: true,
      },
    });

    return rows.map((row) => ({
      id: Number(row.id),
      addonCourseVideoId: Number(row.addon_course_video_id),
      completedDatetime: row.completed_datetime,
    }));
  }

  async completeVideo(
    studentId: number,
    courseId: number,
    videoId: number
  ): Promise<CompleteVideoResult> {
    const updatedRecord = await this.prisma.$transaction(async (tx) => {
      const now = new Date();

      let record = await tx.student_addon_courses.findUnique({
        where: {
          student_id_addon_course_id: {
            student_id: BigInt(studentId),
            addon_course_id: BigInt(courseId),
          },
        },
      });

      if (!record) {
        record = await tx.student_addon_courses.create({
          data: {
            student_id: BigInt(studentId),
            addon_course_id: BigInt(courseId),
            start_datetime: now,
            last_updated: now,
            status: 'in_progress',
          },
        });
      }

      const existingVideoCompletion = await tx.student_addon_course_videos.findUnique({
        where: {
          student_id_addon_course_video_id: {
            student_id: BigInt(studentId),
            addon_course_video_id: BigInt(videoId),
          },
        },
      });

      if (!existingVideoCompletion) {
        await tx.student_addon_course_videos.create({
          data: {
            student_addon_course_id: record.id,
            student_id: BigInt(studentId),
            addon_course_video_id: BigInt(videoId),
            completed_datetime: now,
          },
        });
      }

      const activeVideoRows = await tx.addon_course_videos.findMany({
        where: {
          addon_course_id: BigInt(courseId),
          status: 'Active',
        },
        select: { id: true },
      });

      const activeVideoIds = activeVideoRows.map((v) => v.id);

      const completedCount =
        activeVideoIds.length > 0
          ? await tx.student_addon_course_videos.count({
              where: {
                student_id: BigInt(studentId),
                addon_course_video_id: { in: activeVideoIds },
              },
            })
          : 0;

      const updateData: Prisma.student_addon_coursesUpdateInput = {
        last_updated: now,
      };

      if (record.status !== 'completed' && completedCount >= activeVideoIds.length) {
        updateData.status = 'completed';
        updateData.end_datetime = now;
      }

      return tx.student_addon_courses.update({
        where: { id: record.id },
        data: updateData,
      });
    });

    const activeVideoRows = await this.prisma.addon_course_videos.findMany({
      where: {
        addon_course_id: BigInt(courseId),
        status: 'Active',
      },
      select: { id: true },
    });
    const activeVideoIds = activeVideoRows.map((v) => v.id);

    const completedRows =
      activeVideoIds.length > 0
        ? await this.prisma.student_addon_course_videos.findMany({
            where: {
              student_id: BigInt(studentId),
              addon_course_video_id: { in: activeVideoIds },
            },
            select: { addon_course_video_id: true },
          })
        : [];

    const completedVideoIds = completedRows.map((r) => Number(r.addon_course_video_id));

    return {
      studentAddonCourse: this.mapStudentCourse(updatedRecord),
      totalVideos: activeVideoIds.length,
      completedVideos: completedVideoIds.length,
      completedVideoIds,
    };
  }

  async studentExists(studentId: number): Promise<boolean> {
    const count = await this.prisma.students.count({
      where: { id: BigInt(studentId) },
    });
    return count > 0;
  }

  async listCourseStudents(
    filter: ListAddonCourseStudentsFilter
  ): Promise<PaginatedResult<AddonCourseStudentProgressRow>> {
    const where: Prisma.student_addon_coursesWhereInput = {
      addon_course_id: BigInt(filter.addonCourseId),
      status: filter.status ? filter.status : { not: 'deleted' },
    };

    if (filter.search) {
      where.student = {
        OR: [
          { first_name: { contains: filter.search } },
          { last_name: { contains: filter.search } },
          { mobile_no: { contains: filter.search } },
        ],
      };
    }

    const skip = (filter.page - 1) * filter.perPage;

    const [total, rows] = await Promise.all([
      this.prisma.student_addon_courses.count({ where }),
      this.prisma.student_addon_courses.findMany({
        where,
        orderBy: { last_updated: 'desc' },
        skip,
        take: filter.perPage,
        include: {
          student: {
            select: {
              id: true,
              first_name: true,
              last_name: true,
              mobile_no: true,
              email: true,
            },
          },
          student_addon_course_videos: {
            where: {
              addon_course_video: {
                addon_course_id: BigInt(filter.addonCourseId),
                status: 'Active',
              },
            },
            select: { id: true },
          },
        },
      }),
    ]);

    const items: AddonCourseStudentProgressRow[] = rows.map((row) => ({
      id: Number(row.id),
      studentId: Number(row.student_id),
      studentName: `${row.student.first_name} ${row.student.last_name}`.trim(),
      mobileNo: row.student.mobile_no,
      email: row.student.email,
      startDatetime: row.start_datetime,
      lastUpdated: row.last_updated,
      endDatetime: row.end_datetime,
      status: row.status,
      completedVideos: row.student_addon_course_videos.length,
    }));

    return { items, total };
  }

  private mapCourse(
    raw: RawCourse,
    videos?: AddonCourseVideo[],
    videosCount?: number
  ): AddonCourse {
    return new AddonCourse({
      id: Number(raw.id),
      name: raw.name,
      description: raw.description,
      icon: raw.icon,
      coverImage: raw.cover_image,
      status: raw.status,
      createdBy: raw.created_by !== null ? Number(raw.created_by) : null,
      updatedBy: raw.updated_by !== null ? Number(raw.updated_by) : null,
      createdAt: raw.created_at,
      updatedAt: raw.updated_at,
      videos,
      videosCount,
    });
  }

  private mapVideo(raw: RawVideo): AddonCourseVideo {
    return new AddonCourseVideo({
      id: Number(raw.id),
      addonCourseId: Number(raw.addon_course_id),
      title: raw.title,
      description: raw.description,
      dyntubeVideoId: raw.dyntube_video_id,
      thumbnail: raw.thumbnail,
      duration: raw.duration,
      priority: raw.priority,
      status: raw.status,
      createdBy: raw.created_by !== null ? Number(raw.created_by) : null,
      updatedBy: raw.updated_by !== null ? Number(raw.updated_by) : null,
      createdAt: raw.created_at,
      updatedAt: raw.updated_at,
    });
  }

  private mapStudentCourse(raw: RawStudentCourse): StudentAddonCourse {
    return new StudentAddonCourse({
      id: Number(raw.id),
      studentId: Number(raw.student_id),
      addonCourseId: Number(raw.addon_course_id),
      startDatetime: raw.start_datetime,
      lastUpdated: raw.last_updated,
      endDatetime: raw.end_datetime,
      status: raw.status,
    });
  }
}

