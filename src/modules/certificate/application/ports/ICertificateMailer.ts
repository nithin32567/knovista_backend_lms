export interface SendCertificateEmailParams {
  toEmail: string;
  studentFirstName: string;
  studentLastName: string;
  certificateId: number;
  certificateTypeName: string | null;
  startDate: Date | null;
  endDate: Date | null;
  attachmentPath: string;
  customMessage: string | null;
}

export interface ICertificateMailer {
  send(params: SendCertificateEmailParams): Promise<void>;
}

export interface SendCertificateWhatsappParams {
  phoneNumber: string;
  studentFullName: string;
  certificateId: number;
  studentId: number;
}

export interface ICertificateWhatsappNotifier {
  notifyIssued(params: SendCertificateWhatsappParams): Promise<void>;
}

