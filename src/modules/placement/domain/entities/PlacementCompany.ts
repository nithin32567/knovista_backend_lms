import { PlacementDetail } from './PlacementDetail';

export type PlacementCompanyStatus = 'active' | 'inactive' | 'deleted';
export type PlacementAuthStatus = 'pending' | 'approved' | 'rejected';

export interface PlacementCompanyTrainerSummary {
  id: number;
  name: string;
  email: string;
}

export interface PlacementCompanySectionSummary {
  id: number;
  name: string;
  trainer: PlacementCompanyTrainerSummary | null;
}

export interface PlacementCompanyProps {
  id: number;
  name: string;
  noOfVaccancies: number | null;
  date: Date | null;
  contactPerson: string | null;
  contactNumber: string | null;
  intershipProgram: number | null;
  email: string | null;
  location: string | null;
  salaryPackage: string | null;
  jobDescription: string | null;
  status: PlacementCompanyStatus;
  createdBy: number | null;
  createdUser: string | null;
  updatedBy: number | null;
  authStatus: PlacementAuthStatus;
  authAt: Date | null;
  authBy: number | null;
  createdAt: Date | null;
  updatedAt: Date | null;
  section?: PlacementCompanySectionSummary | null | undefined;
  placementDetails?: PlacementDetail[] | undefined;
}

export class PlacementCompany {
  private readonly props: PlacementCompanyProps;

  constructor(props: PlacementCompanyProps) {
    this.props = props;
  }

  get id(): number {
    return this.props.id;
  }

  get name(): string {
    return this.props.name;
  }

  get noOfVaccancies(): number | null {
    return this.props.noOfVaccancies;
  }

  get date(): Date | null {
    return this.props.date;
  }

  get contactPerson(): string | null {
    return this.props.contactPerson;
  }

  get contactNumber(): string | null {
    return this.props.contactNumber;
  }

  get intershipProgram(): number | null {
    return this.props.intershipProgram;
  }

  get email(): string | null {
    return this.props.email;
  }

  get location(): string | null {
    return this.props.location;
  }

  get salaryPackage(): string | null {
    return this.props.salaryPackage;
  }

  get jobDescription(): string | null {
    return this.props.jobDescription;
  }

  get status(): PlacementCompanyStatus {
    return this.props.status;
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

  get authStatus(): PlacementAuthStatus {
    return this.props.authStatus;
  }

  get authAt(): Date | null {
    return this.props.authAt;
  }

  get authBy(): number | null {
    return this.props.authBy;
  }

  get createdAt(): Date | null {
    return this.props.createdAt;
  }

  get updatedAt(): Date | null {
    return this.props.updatedAt;
  }

  get section(): PlacementCompanySectionSummary | null {
    return this.props.section ?? null;
  }

  get placementDetails(): PlacementDetail[] {
    return this.props.placementDetails ?? [];
  }

  isDeleted(): boolean {
    return this.props.status === 'deleted';
  }

  isPendingApproval(): boolean {
    return this.props.authStatus === 'pending';
  }
}

