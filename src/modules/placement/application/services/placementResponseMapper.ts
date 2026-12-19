import { PlacementCompany } from '../../domain/entities/PlacementCompany';
import { PlacementDetail } from '../../domain/entities/PlacementDetail';

function formatDateOnly(value: Date | null): string | null {
  if (!value) {
    return null;
  }
  return value.toISOString().slice(0, 10);
}

function formatIsoTimestamp(value: Date | null): string | null {
  return value ? value.toISOString() : null;
}

export interface SerializedPlacementDetail {
  id: number;
  placement_company_id: number;
  student_id: number | null;
  remarks: string | null;
  status: string;
  created_at: string | null;
  created_by: number | null;
  updated_at: string | null;
  updated_by: number | null;
  interview_date: string | null;
  second_status: string | null;
  second_interview: string | null;
  second_remarks: string | null;
  third_status: string | null;
  third_interview: string | null;
  third_remarks: string | null;
  student: {
    id: number;
    name: string;
    email: string;
  } | null;
  created_user: string | null;
}

export interface SerializedPlacementCompany {
  id: number;
  name: string;
  no_of_vaccancies: number | null;
  date: string | null;
  contact_person: string | null;
  contact_number: string | null;
  intership_program: number | null;
  email: string | null;
  location: string | null;
  salary_package: string | null;
  job_description: string | null;
  status: string;
  created_at: string | null;
  created_by: number | null;
  created_user: string | null;
  updated_at: string | null;
  updated_by: number | null;
  auth_status: string;
  auth_at: string | null;
  auth_by: number | null;
  section: {
    id: number;
    name: string;
    trainer: {
      id: number;
      name: string;
      email: string;
    } | null;
  } | null;
  placement_details: SerializedPlacementDetail[];
}

export function serializePlacementDetail(detail: PlacementDetail): SerializedPlacementDetail {
  return {
    id: detail.id,
    placement_company_id: detail.placementCompanyId,
    student_id: detail.studentId,
    remarks: detail.remarks,
    status: detail.status,
    created_at: formatIsoTimestamp(detail.createdAt),
    created_by: detail.createdBy,
    updated_at: formatIsoTimestamp(detail.updatedAt),
    updated_by: detail.updatedBy,
    interview_date: formatDateOnly(detail.interviewDate),
    second_status: detail.secondStatus,
    second_interview: formatDateOnly(detail.secondInterview),
    second_remarks: detail.secondRemarks,
    third_status: detail.thirdStatus,
    third_interview: formatDateOnly(detail.thirdInterview),
    third_remarks: detail.thirdRemarks,
    student: detail.student,
    created_user: detail.createdUser,
  };
}

export function serializePlacementCompany(company: PlacementCompany): SerializedPlacementCompany {
  return {
    id: company.id,
    name: company.name,
    no_of_vaccancies: company.noOfVaccancies,
    date: formatDateOnly(company.date),
    contact_person: company.contactPerson,
    contact_number: company.contactNumber,
    intership_program: company.intershipProgram,
    email: company.email,
    location: company.location,
    salary_package: company.salaryPackage,
    job_description: company.jobDescription,
    status: company.status,
    created_at: formatIsoTimestamp(company.createdAt),
    created_by: company.createdBy,
    created_user: company.createdUser,
    updated_at: formatIsoTimestamp(company.updatedAt),
    updated_by: company.updatedBy,
    auth_status: company.authStatus,
    auth_at: formatIsoTimestamp(company.authAt),
    auth_by: company.authBy,
    section: company.section,
    placement_details: company.placementDetails.map(serializePlacementDetail),
  };
}

