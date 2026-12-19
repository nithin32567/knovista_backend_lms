import { AddonCourseVideo, AddonCourseVideoResponse, resolveAddonStorageUrl } from './AddonCourseVideo';

export interface AddonCourseProps {
  id: number;
  name: string;
  description: string | null;
  icon: string | null;
  coverImage: string | null;
  status: string;
  createdBy: number | null;
  updatedBy: number | null;
  createdAt: Date | null;
  updatedAt: Date | null;
  videos?: AddonCourseVideo[] | undefined;
  videosCount?: number | undefined;
}

export interface AddonCourseResponse {
  id: number;
  name: string;
  description: string | null;
  icon: string | null;
  cover_image: string | null;
  icon_url: string | null;
  cover_image_url: string | null;
  status: string;
  created_by: number | null;
  updated_by: number | null;
  created_at: string | null;
  updated_at: string | null;
  videos_count?: number;
  videos?: AddonCourseVideoResponse[];
}

export class AddonCourse {
  constructor(private readonly props: AddonCourseProps) {}

  get id(): number {
    return this.props.id;
  }
  get name(): string {
    return this.props.name;
  }
  get description(): string | null {
    return this.props.description;
  }
  get icon(): string | null {
    return this.props.icon;
  }
  get coverImage(): string | null {
    return this.props.coverImage;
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
  get videos(): AddonCourseVideo[] | undefined {
    return this.props.videos;
  }
  get videosCount(): number | undefined {
    return this.props.videosCount;
  }

  toResponseObject(): AddonCourseResponse {
    const base: AddonCourseResponse = {
      id: this.id,
      name: this.name,
      description: this.description,
      icon: this.icon,
      cover_image: this.coverImage,
      icon_url: resolveAddonStorageUrl(this.icon),
      cover_image_url: resolveAddonStorageUrl(this.coverImage),
      status: this.status,
      created_by: this.createdBy,
      updated_by: this.updatedBy,
      created_at: this.createdAt ? this.createdAt.toISOString() : null,
      updated_at: this.updatedAt ? this.updatedAt.toISOString() : null,
    };

    if (this.props.videosCount !== undefined) {
      base.videos_count = this.props.videosCount;
    }

    if (this.props.videos !== undefined) {
      base.videos = this.props.videos.map((v) => v.toResponseObject());
    }

    return base;
  }
}

