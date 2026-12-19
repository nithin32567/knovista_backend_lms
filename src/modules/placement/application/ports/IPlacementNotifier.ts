export interface IPlacementNotifier {
  notifyCompanyApprovers(companyName: string, message: string): Promise<void>;
  notifyStudent(studentId: number, title: string, message: string, type: string): Promise<void>;
}

