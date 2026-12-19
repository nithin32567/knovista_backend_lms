import { AddonCourse } from '../entities/AddonCourse';
import { AddonCourseVideo } from '../entities/AddonCourseVideo';
import { StudentAddonCourse } from '../entities/StudentAddonCourse';

export interface ListAddonCoursesFilter {
  name?: string | undefined;
  status?: string | undefined;
  page: number;
  perPage: number;
}

export interface ListStudentAddonCoursesFilter {
  name?: string | undefined;
  page: number;
  perPage: number;
}

export interface ListAddonCourseVideosFilter {
  addonCourseId: number;
  title?: string | undefined;
  status?: string | undefined;
  page: number;
  perPage: number;
}

export interface ListAddonCourseStudentsFilter {
  addonCourseId: number;
  search?: string | undefined;
  status?: string | undefined;
  page: number;
  perPage: number;
}

export interface CreateAddonCourseData {
  name: string;
  description?: string | null | undefined;
  icon?: string | null | undefined;
  coverImage?: string | null | undefined;
  status: string;
  createdBy: number;
  updatedBy: number;
}

export interface SyncVideoItemData {
  id?: number | undefined;
  title: string;
  description?: string | null | undefined;
  dyntubeVideoId: string;
  thumbnail?: string | null | undefined;
  duration?: number | null | undefined;
  priority: number;
  status: string;
}

export interface UpdateAddonCourseData {
  name?: string | undefined;
  description?: string | null | undefined;
  icon?: string | undefined;
  coverImage?: string | undefined;
  status?: string | undefined;
  updatedBy: number;
  videos?: SyncVideoItemData[] | undefined;
}

export interface CreateVideoItemData {
  title: string;
  description?: string | null | undefined;
  dyntubeVideoId: string;
  thumbnail?: string | null | undefined;
  duration?: number | null | undefined;
  priority?: number | undefined;
  status: string;
}

export interface UpdateVideoItemData {
  title?: string | undefined;
  description?: string | null | undefined;
  dyntubeVideoId?: string | undefined;
  thumbnail?: string | undefined;
  duration?: number | null | undefined;
  priority?: number | undefined;
  status?: string | undefined;
  updatedBy: number;
}

export interface AddonCourseStudentProgressRow {
  id: number;
  studentId: number;
  studentName: string;
  mobileNo: string;
  email: string;
  startDatetime: Date;
  lastUpdated: Date;
  endDatetime: Date | null;
  status: string;
  completedVideos: number;
}

export interface StudentVideoCompletionRecord {
  id: number;
  addonCourseVideoId: number;
  completedDatetime: Date;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
}

export interface CompleteVideoResult {
  studentAddonCourse: StudentAddonCourse;
  totalVideos: number;
  completedVideos: number;
  completedVideoIds: number[];
}

export interface IAddonCourseRepository {
  findManyForStaff(filter: ListAddonCoursesFilter): Promise<PaginatedResult<AddonCourse>>;
  findManyActiveForStudent(filter: ListStudentAddonCoursesFilter): Promise<PaginatedResult<AddonCourse>>;
  findById(id: number, includeDeleted?: boolean): Promise<AddonCourse | null>;
  findActiveById(id: number): Promise<AddonCourse | null>;
  create(data: CreateAddonCourseData): Promise<AddonCourse>;
  updateWithVideos(
    courseId: number,
    data: UpdateAddonCourseData
  ): Promise<{ course: AddonCourse; removedFiles: string[] }>;
  softDeleteCourse(courseId: number, userId: number): Promise<void>;
  countValidVideoIdsForCourse(courseId: number, videoIds: number[]): Promise<number>;
  addVideos(courseId: number, videos: CreateVideoItemData[], userId: number): Promise<{
    addedVideos: AddonCourseVideo[];
    course: AddonCourse;
  }>;
  listVideos(filter: ListAddonCourseVideosFilter): Promise<PaginatedResult<AddonCourseVideo>>;
  findVideoById(courseId: number, videoId: number): Promise<AddonCourseVideo | null>;
  findActiveVideoById(courseId: number, videoId: number): Promise<AddonCourseVideo | null>;
  updateVideo(
    courseId: number,
    videoId: number,
    data: UpdateVideoItemData
  ): Promise<{ video: AddonCourseVideo; oldThumbnail: string | null }>;
  softDeleteVideo(courseId: number, videoId: number, userId: number): Promise<AddonCourse>;
  listActiveVideosByCourse(courseId: number): Promise<AddonCourseVideo[]>;
  countActiveVideosByCourse(courseId: number): Promise<number>;
  findStudentCourse(studentId: number, courseId: number): Promise<StudentAddonCourse | null>;
  startOrTouchStudentCourse(
    studentId: number,
    courseId: number
  ): Promise<{ record: StudentAddonCourse; created: boolean }>;
  listStudentVideoCompletions(
    studentId: number,
    videoIds: number[]
  ): Promise<StudentVideoCompletionRecord[]>;
  completeVideo(
    studentId: number,
    courseId: number,
    videoId: number
  ): Promise<CompleteVideoResult>;
  studentExists(studentId: number): Promise<boolean>;
  listCourseStudents(
    filter: ListAddonCourseStudentsFilter
  ): Promise<PaginatedResult<AddonCourseStudentProgressRow>>;
}

