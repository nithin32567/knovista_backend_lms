export type PlacementDetailStatus =
  | 'pending'
  | 'scheduled'
  | 'Placed'
  | 'Rejected'
  | 'No Response'
  | 'Not Attended'
  | 'hold';

export type InterviewRoundOrder = 'first' | 'second' | 'third';

export interface PlacementStudentSummary {
  id: number;
  name: string;
  email: string;
}

export interface PlacementDetailProps {
  id: number;
  placementCompanyId: number;
  studentId: number | null;
  remarks: string | null;
  status: PlacementDetailStatus;
  interviewDate: Date | null;
  secondRemarks: string | null;
  secondStatus: string | null;
  secondInterview: Date | null;
  secondCreatedBy: number | null;
  secondCreatedAt: Date | null;
  thirdRemarks: string | null;
  thirdStatus: string | null;
  thirdInterview: Date | null;
  thirdCreatedBy: number | null;
  thirdCreatedAt: Date | null;
  createdBy: number | null;
  createdUser: string | null;
  updatedBy: number | null;
  createdAt: Date | null;
  updatedAt: Date | null;
  student?: PlacementStudentSummary | null | undefined;
}

export class PlacementDetail {
  private readonly props: PlacementDetailProps;

  constructor(props: PlacementDetailProps) {
    this.props = props;
  }

  get id(): number {
    return this.props.id;
  }

  get placementCompanyId(): number {
    return this.props.placementCompanyId;
  }

  get studentId(): number | null {
    return this.props.studentId;
  }

  get remarks(): string | null {
    return this.props.remarks;
  }

  get status(): PlacementDetailStatus {
    return this.props.status;
  }

  get interviewDate(): Date | null {
    return this.props.interviewDate;
  }

  get secondRemarks(): string | null {
    return this.props.secondRemarks;
  }

  get secondStatus(): string | null {
    return this.props.secondStatus;
  }

  get secondInterview(): Date | null {
    return this.props.secondInterview;
  }

  get secondCreatedBy(): number | null {
    return this.props.secondCreatedBy;
  }

  get secondCreatedAt(): Date | null {
    return this.props.secondCreatedAt;
  }

  get thirdRemarks(): string | null {
    return this.props.thirdRemarks;
  }

  get thirdStatus(): string | null {
    return this.props.thirdStatus;
  }

  get thirdInterview(): Date | null {
    return this.props.thirdInterview;
  }

  get thirdCreatedBy(): number | null {
    return this.props.thirdCreatedBy;
  }

  get thirdCreatedAt(): Date | null {
    return this.props.thirdCreatedAt;
  }

  get createdBy(): number | null {
    return this.props.createdBy;
  }

  get createdUser(): string | null {
    return this.props.createdUser;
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

  get student(): PlacementStudentSummary | null {
    return this.props.student ?? null;
  }
}

