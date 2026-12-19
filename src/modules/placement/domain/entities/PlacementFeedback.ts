export interface PlacementTypeProps {
  id: number;
  name: string;
  sendEmail: boolean;
  status: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export class PlacementType {
  private readonly props: PlacementTypeProps;

  constructor(props: PlacementTypeProps) {
    this.props = props;
  }

  get id(): number {
    return this.props.id;
  }

  get name(): string {
    return this.props.name;
  }

  get sendEmail(): boolean {
    return this.props.sendEmail;
  }

  get status(): string {
    return this.props.status;
  }

  get createdAt(): Date | null {
    return this.props.createdAt;
  }

  get updatedAt(): Date | null {
    return this.props.updatedAt;
  }
}

export interface StudentSectionPlacementProps {
  id: number;
  studentId: number;
  studentSectionId: number;
  placementTypeId: number;
  emailSendRequired: string;
  emailSentAt: Date | null;
  createdBy: number | null;
  createdAt: Date;
}

export class StudentSectionPlacement {
  private readonly props: StudentSectionPlacementProps;

  constructor(props: StudentSectionPlacementProps) {
    this.props = props;
  }

  get id(): number {
    return this.props.id;
  }

  get studentId(): number {
    return this.props.studentId;
  }

  get studentSectionId(): number {
    return this.props.studentSectionId;
  }

  get placementTypeId(): number {
    return this.props.placementTypeId;
  }

  get emailSendRequired(): string {
    return this.props.emailSendRequired;
  }

  get emailSentAt(): Date | null {
    return this.props.emailSentAt;
  }

  get createdBy(): number | null {
    return this.props.createdBy;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }
}

export interface StudentSectionPlacementFeedbackProps {
  id: number;
  studentId: number;
  placementId: number;
  feedback: string | null;
  createdAt: Date;
}

export class StudentSectionPlacementFeedback {
  private readonly props: StudentSectionPlacementFeedbackProps;

  constructor(props: StudentSectionPlacementFeedbackProps) {
    this.props = props;
  }

  get id(): number {
    return this.props.id;
  }

  get studentId(): number {
    return this.props.studentId;
  }

  get placementId(): number {
    return this.props.placementId;
  }

  get feedback(): string | null {
    return this.props.feedback;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }
}

export interface PlacementOfficerStudentItem {
  student_id: number;
  student_section_id: number;
  first_name: string;
  last_name: string;
  gender: string;
  mobile_no: string;
  alternate_mobile_no: string | null;
  parent_mobile_no: string | null;
  parent_name: string | null;
  email: string;
  username: string;
  profile_pic: string | null;
  qualification: string | null;
  batch_name: string;
  batch_id: number;
  section_id: number;
  expected_start_date: string | null;
  expected_end_date: string | null;
  status: string;
  section_name: string | null;
  program_name: string | null;
}

