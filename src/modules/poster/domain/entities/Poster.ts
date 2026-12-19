export interface PosterProps {
  id: number;
  title: string;
  startDate: Date | null;
  endDate: Date | null;
  image: string | null;
  status: string;
  createdBy: number | null;
  updatedBy: number | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface PosterResponseObject {
  id: number;
  title: string;
  start_date: string | null;
  end_date: string | null;
  image: string | null;
  status: string;
  created_by: number | null;
  updated_by: number | null;
  created_at: string | null;
  updated_at: string | null;
}

export function resolvePosterImageUrl(image: string | null, appUrl: string): string | null {
  if (!image) {
    return null;
  }

  const trimmed = image.trim();
  if (!trimmed) {
    return null;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  const baseUrl = appUrl.replace(/\/+$/, '');
  const normalized = trimmed
    .replace(/^\/?storage\/posters\//, '')
    .replace(/^public\//, '')
    .replace(/^posters\//, '')
    .replace(/^\/+/, '');

  return `${baseUrl}/storage/posters/${normalized}`;
}

export class Poster {
  constructor(private readonly props: PosterProps) {}

  get id(): number {
    return this.props.id;
  }

  get title(): string {
    return this.props.title;
  }

  get startDate(): Date | null {
    return this.props.startDate;
  }

  get endDate(): Date | null {
    return this.props.endDate;
  }

  get image(): string | null {
    return this.props.image;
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

  public isDeleted(): boolean {
    return this.props.status.toLowerCase() === 'deleted';
  }

  public toResponseObject(appUrl: string): PosterResponseObject {
    return {
      id: this.props.id,
      title: this.props.title,
      start_date: this.props.startDate ? this.props.startDate.toISOString() : null,
      end_date: this.props.endDate ? this.props.endDate.toISOString() : null,
      image: resolvePosterImageUrl(this.props.image, appUrl),
      status: this.props.status,
      created_by: this.props.createdBy,
      updated_by: this.props.updatedBy,
      created_at: this.props.createdAt ? this.props.createdAt.toISOString() : null,
      updated_at: this.props.updatedAt ? this.props.updatedAt.toISOString() : null,
    };
  }
}

