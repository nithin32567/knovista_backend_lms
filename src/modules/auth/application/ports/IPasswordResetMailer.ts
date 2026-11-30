export interface IPasswordResetMailer {
  send(email: string, otp: string, expiresAt: Date): Promise<void>;
}
