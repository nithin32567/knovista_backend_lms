import { randomInt } from 'node:crypto';
import { IStudentRepository } from '../../domain/repositories/IStudentRepository';
import { IPasswordResetRepository } from '../../domain/repositories/IPasswordResetRepository';
import { IPasswordResetMailer } from '../ports/IPasswordResetMailer';
import { ForgotPasswordInput } from '../dto/StudentAuthDTO';

export class ForgotPasswordUseCase {
  constructor(
    private readonly studentRepository: IStudentRepository,
    private readonly passwordResetRepository: IPasswordResetRepository,
    private readonly passwordResetMailer: IPasswordResetMailer
  ) {}

  async execute(input: ForgotPasswordInput): Promise<{ message: string }> {
    const student = await this.studentRepository.findByEmail(input.email);
    if (!student || student.status === 'Deleted') return { message: 'If the account exists, a reset code has been sent.' };

    const otp = randomInt(100000, 1000000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await this.passwordResetRepository.create({
      email: student.email,
      token: otp,
      guard: 'student',
      expiresAt,
    });
    await this.passwordResetMailer.send(student.email, otp, expiresAt);

    return {
      message: 'If the account exists, a reset code has been sent.',
    };
  }
}

