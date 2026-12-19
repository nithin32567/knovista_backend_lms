import {
  PlacementAuthStatus,
  PlacementCompany,
  PlacementCompanySectionSummary,
  PlacementCompanyStatus,
} from '../../domain/entities/PlacementCompany';
import {
  PlacementDetail,
  PlacementDetailStatus,
} from '../../domain/entities/PlacementDetail';

export interface RawTutorSummary {
  id: bigint;
  first_name: string;
  last_name: string;
  email: string;
}

export interface RawPlacementDetailRow {
  id: bigint;
  placement_company_id: bigint;
  student_id: bigint | null;
  remarks: string | null;
  status: string;
  interview_date: Date | null;
  second_remarks: string | null;
  second_status: string | null;
  second_interview: Date | null;
  second_created_by: bigint | null;
  second_created_at: Date | null;
  third_remarks: string | null;
  third_status: string | null;
  third_interview: Date | null;
  third_created_by: bigint | null;
  third_created_at: Date | null;
  created_by: bigint | null;
  updated_by: bigint | null;
  created_at: Date | null;
  updated_at: Date | null;
  student?: {
    id: bigint;
    first_name: string;
    last_name: string;
    email: string;
  } | null;
  creator?: {
    id: bigint;
    first_name: string;
    last_name: string;
  } | null;
}

export interface RawPlacementCompanyRow {
  id: bigint;
  name: string;
  no_of_vaccancies: number | null;
  date: Date | null;
  contact_person: string | null;
  contact_number: string | null;
  intership_program: bigint | null;
  email: string | null;
  location: string | null;
  salary_package: string | null;
  job_description: string | null;
  status: string;
  created_by: bigint | null;
  updated_by: bigint | null;
  auth_status: string;
  auth_at: Date | null;
  auth_by: bigint | null;
  created_at: Date | null;
  updated_at: Date | null;
  section?: {
    id: bigint;
    name: string;
    program_section_batches: Array<{ tutor_id: bigint | null }>;
  } | null;
  creator?: {
    id: bigint;
    first_name: string;
    last_name: string;
  } | null;
  placement_details?: RawPlacementDetailRow[];
}

function fullName(first: string, last: string): string {
  return `${first} ${last}`.trim();
}

export function mapPlacementDetailRow(row: RawPlacementDetailRow): PlacementDetail {
  return new PlacementDetail({
    id: Number(row.id),
    placementCompanyId: Number(row.placement_company_id),
    studentId: row.student_id !== null ? Number(row.student_id) : null,
    remarks: row.remarks,
    status: row.status as PlacementDetailStatus,
    interviewDate: row.interview_date,
    secondRemarks: row.second_remarks,
    secondStatus: row.second_status,
    secondInterview: row.second_interview,
    secondCreatedBy: row.second_created_by !== null ? Number(row.second_created_by) : null,
    secondCreatedAt: row.second_created_at,
    thirdRemarks: row.third_remarks,
    thirdStatus: row.third_status,
    thirdInterview: row.third_interview,
    thirdCreatedBy: row.third_created_by !== null ? Number(row.third_created_by) : null,
    thirdCreatedAt: row.third_created_at,
    createdBy: row.created_by !== null ? Number(row.created_by) : null,
    createdUser: row.creator ? fullName(row.creator.first_name, row.creator.last_name) : null,
    updatedBy: row.updated_by !== null ? Number(row.updated_by) : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    student: row.student
      ? {
          id: Number(row.student.id),
          name: fullName(row.student.first_name, row.student.last_name),
          email: row.student.email,
        }
      : null,
  });
}

export function mapPlacementCompanyRow(
  row: RawPlacementCompanyRow,
  tutorMap: Map<string, RawTutorSummary>
): PlacementCompany {
  let sectionSummary: PlacementCompanySectionSummary | null = null;
  if (row.section) {
    const tutorId = row.section.program_section_batches[0]?.tutor_id;
    const tutor =
      tutorId !== undefined && tutorId !== null ? tutorMap.get(tutorId.toString()) : undefined;
    sectionSummary = {
      id: Number(row.section.id),
      name: row.section.name,
      trainer: tutor
        ? {
            id: Number(tutor.id),
            name: fullName(tutor.first_name, tutor.last_name),
            email: tutor.email,
          }
        : null,
    };
  }

  return new PlacementCompany({
    id: Number(row.id),
    name: row.name,
    noOfVaccancies: row.no_of_vaccancies,
    date: row.date,
    contactPerson: row.contact_person,
    contactNumber: row.contact_number,
    intershipProgram: row.intership_program !== null ? Number(row.intership_program) : null,
    email: row.email,
    location: row.location,
    salaryPackage: row.salary_package,
    jobDescription: row.job_description,
    status: row.status as PlacementCompanyStatus,
    createdBy: row.created_by !== null ? Number(row.created_by) : null,
    createdUser: row.creator ? fullName(row.creator.first_name, row.creator.last_name) : null,
    updatedBy: row.updated_by !== null ? Number(row.updated_by) : null,
    authStatus: row.auth_status as PlacementAuthStatus,
    authAt: row.auth_at,
    authBy: row.auth_by !== null ? Number(row.auth_by) : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    section: sectionSummary,
    placementDetails: (row.placement_details ?? []).map(mapPlacementDetailRow),
  });
}

