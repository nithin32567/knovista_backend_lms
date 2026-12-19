export interface SendPlacementTermsEmailParams {
  toEmail: string;
  studentFirstName: string;
  studentLastName: string;
  placementTypeName: string;
  sectionName: string | null;
  attachmentPath: string;
}

export interface IPlacementMailer {
  sendTermsEmail(params: SendPlacementTermsEmailParams): Promise<void>;
}

