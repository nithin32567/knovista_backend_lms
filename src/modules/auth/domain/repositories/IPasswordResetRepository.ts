export interface CreatePasswordResetParams {
  email: string;
  token: string;
  guard: string;
  expiresAt: Date;
}

export interface IPasswordResetRepository {
  create(params: CreatePasswordResetParams): Promise<void>;
  resetStudentPassword(email: string, otp: string, passwordHash: string): Promise<boolean>;
}
