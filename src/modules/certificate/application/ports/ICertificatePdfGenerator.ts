export interface RenderCertificatePdfInput {
  certificateId: number;
  certificateNumber: string;
  certificateTypeName: string;
  studentFirstName: string;
  studentLastName: string;
  studentGender: string | null;
  sectionName: string;
  sectionPosition: string | null;
  programName: string;
  startDate: Date | null;
  endDate: Date | null;
  issuedDate: Date;
}

export interface ICertificatePdfGenerator {
  generate(input: RenderCertificatePdfInput): Promise<Buffer>;
}

