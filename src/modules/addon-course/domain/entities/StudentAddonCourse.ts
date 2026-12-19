export interface StudentAddonCourseProps {
  id: number;
  studentId: number;
  addonCourseId: number;
  startDatetime: Date;
  lastUpdated: Date;
  endDatetime: Date | null;
  status: string;
}

export interface StudentAddonCourseResponse {
  id: number;
  student_id: number;
  addon_course_id: number;
  start_datetime: string;
  last_updated: string;
  end_datetime: string | null;
  status: string;
}

export class StudentAddonCourse {
  constructor(private readonly props: StudentAddonCourseProps) {}

  get id(): number {
    return this.props.id;
  }
  get studentId(): number {
    return this.props.studentId;
  }
  get addonCourseId(): number {
    return this.props.addonCourseId;
  }
  get startDatetime(): Date {
    return this.props.startDatetime;
  }
  get lastUpdated(): Date {
    return this.props.lastUpdated;
  }
  get endDatetime(): Date | null {
    return this.props.endDatetime;
  }
  get status(): string {
    return this.props.status;
  }

  toResponseObject(): StudentAddonCourseResponse {
    return {
      id: this.id,
      student_id: this.studentId,
      addon_course_id: this.addonCourseId,
      start_datetime: this.startDatetime.toISOString(),
      last_updated: this.lastUpdated.toISOString(),
      end_datetime: this.endDatetime ? this.endDatetime.toISOString() : null,
      status: this.status,
    };
  }
}

