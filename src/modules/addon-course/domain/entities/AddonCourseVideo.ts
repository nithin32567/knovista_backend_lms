import { env } from '../../../../config/env';

export function resolveAddonStorageUrl(filePath: string | null): string | null {
  if (!filePath) {
    return null;
  }
  if (filePath.startsWith('http://') || filePath.startsWith('https://')) {
    return filePath;
  }
  const baseUrl = env.APP_URL.replace(/\/+$/, '');
  if (filePath.startsWith('/storage/')) {
    return `${baseUrl}${filePath}`;
  }
  const cleanPath = filePath.replace(/^\/+/, '');
  return `${baseUrl}/storage/${cleanPath}`;
}

export interface AddonCourseVideoProps {
  id: number;
  addonCourseId: number;
  title: string;
  description: string | null;
  dyntubeVideoId: string;
  thumbnail: string | null;
  duration: number | null;
  priority: number;
  status: string;
  createdBy: number | null;
  updatedBy: number | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface AddonCourseVideoResponse {
  id: number;
  addon_course_id: number;
  title: string;
  description: string | null;
  dyntube_video_id: string;
  thumbnail: string | null;
  thumbnail_url: string | null;
  duration: number | null;
  priority: number;
  status: string;
  created_by: number | null;
  updated_by: number | null;
  created_at: string | null;
  updated_at: string | null;
}

export class AddonCourseVideo {
  constructor(private readonly props: AddonCourseVideoProps) {}

  get id(): number {
    return this.props.id;
  }
  get addonCourseId(): number {
    return this.props.addonCourseId;
  }
  get title(): string {
    return this.props.title;
  }
  get description(): string | null {
    return this.props.description;
  }
  get dyntubeVideoId(): string {
    return this.props.dyntubeVideoId;
  }
  get thumbnail(): string | null {
    return this.props.thumbnail;
  }
  get duration(): number | null {
    return this.props.duration;
  }
  get priority(): number {
    return this.props.priority;
  }
  get status(): string {
    return this.props.status;
  }
  get createdBy(): number | null {
    return this.props.createdBy;
  }
  get updatedBy(): number | null {
    return this.props.updatedBy;
  }
  get createdAt(): Date | null {
    return this.props.createdAt;
  }
  get updatedAt(): Date | null {
    return this.props.updatedAt;
  }

  toResponseObject(): AddonCourseVideoResponse {
    return {
      id: this.id,
      addon_course_id: this.addonCourseId,
      title: this.title,
      description: this.description,
      dyntube_video_id: this.dyntubeVideoId,
      thumbnail: this.thumbnail,
      thumbnail_url: resolveAddonStorageUrl(this.thumbnail),
      duration: this.duration,
      priority: this.priority,
      status: this.status,
      created_by: this.createdBy,
      updated_by: this.updatedBy,
      created_at: this.createdAt ? this.createdAt.toISOString() : null,
      updated_at: this.updatedAt ? this.updatedAt.toISOString() : null,
    };
  }
}

