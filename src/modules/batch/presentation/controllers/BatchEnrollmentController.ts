import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { logger } from '../../../../config/logger';
import { AppError } from '../../../../shared/errors/AppError';
import { UnauthorizedError } from '../../../../shared/errors/UnauthorizedError';
import { ValidationError } from '../../../../shared/errors/ValidationError';
import {
  AssignStudentSectionSchema,
  MarkSelfPlacedSchema,
  RemoveBatchStudentParamsSchema,
  StudentMentorsSchema,
  StudentsBySectionQuerySchema,
  UpdateExpectedEndDateSchema,
} from '../../application/dto/BatchEnrollmentDTO';
import { AssignStudentToBatchUseCase } from '../../application/use-cases/enrollments/AssignStudentToBatchUseCase';
import { BatchEnrollmentCompanionUseCases } from '../../application/use-cases/enrollments/BatchEnrollmentCompanionUseCases';
import { RemoveStudentFromBatchUseCase } from '../../application/use-cases/enrollments/RemoveStudentFromBatchUseCase';
import { StudentMentorContact } from '../../domain/repositories/IBatchEnrollmentRepository';

function dateOnly(value: Date | null | undefined): string | null {
  if (!value) return null;
  return value.toISOString().slice(0, 10);
}

function timestamp(value: Date | null | undefined): string | null {
  return value?.toISOString() ?? null;
}

function formatMentorContact(contact: StudentMentorContact) {
  return {
    id: contact.id,
    first_name: contact.firstName,
    last_name: contact.lastName,
    email: contact.email,
    mobile_no: contact.mobileNo,
    profile_pic: contact.profilePic,
  };
}

export class BatchEnrollmentController {
  constructor(
    private readonly assignUseCase: AssignStudentToBatchUseCase,
    private readonly removeUseCase: RemoveStudentFromBatchUseCase,
    private readonly companions: BatchEnrollmentCompanionUseCases,
  ) {}

  assign = (req: Request, res: Response, next: NextFunction): Promise<void> =>
    this.respond(res, next, async () => {
      const input = AssignStudentSectionSchema.parse(req.body);
      const record = await this.assignUseCase.execute(this.actor(req), input);
      res.status(201).json({
        success: true,
        message: 'Section assigned to student successfully and modules/topics copied',
        data: {
          id: record.id,
          student_id: record.studentId,
          section_id: record.sectionId,
          batch_id: record.batchId,
          expected_start_date: dateOnly(record.expectedStartDate),
          expected_end_date: dateOnly(record.expectedEndDate),
          actual_start_date: dateOnly(record.actualStartDate),
          actual_end_date: dateOnly(record.actualEndDate),
          status: record.status.toLowerCase(),
          progress_percent: record.progressPercent,
          self_placed: record.selfPlaced,
          created_by: record.createdBy,
          updated_by: record.updatedBy,
          created_at: timestamp(record.createdAt),
          updated_at: timestamp(record.updatedAt),
        },
      });
    });

  removeFromBatch = (req: Request, res: Response, next: NextFunction): Promise<void> =>
    this.respond(res, next, async () => {
      const { batch_id, student_id } = RemoveBatchStudentParamsSchema.parse(req.params);
      await this.removeUseCase.execute(this.actor(req), batch_id, student_id);
      res.json({
        success: true,
        message: 'Student removed from batch successfully',
      });
    });

  studentsBySection = (req: Request, res: Response, next: NextFunction): Promise<void> =>
    this.respond(res, next, async () => {
      const { section_id } = StudentsBySectionQuerySchema.parse(req.query);
      const items = await this.companions.listStudentsBySection(this.actor(req), section_id);
      res.json({
        success: true,
        data: items.map((item) => ({
          student_section_id: item.studentSectionId,
          student_id: item.studentId,
          first_name: item.firstName,
          last_name: item.lastName,
          email: item.email,
          mobile_no: item.mobileNo,
          profile_pic: item.profilePic,
          student_status: item.studentStatus,
          batch_id: item.batchId,
          student_section_status: item.studentSectionStatus,
          expected_start_date: dateOnly(item.expectedStartDate),
          expected_end_date: dateOnly(item.expectedEndDate),
          actual_start_date: dateOnly(item.actualStartDate),
          actual_end_date: dateOnly(item.actualEndDate),
        })),
      });
    });

  updateExpectedEndDate = (req: Request, res: Response, next: NextFunction): Promise<void> =>
    this.respond(res, next, async () => {
      const input = UpdateExpectedEndDateSchema.parse(req.body);
      const result = await this.companions.updateExpectedEndDate(this.actor(req), input);
      res.json({
        success: true,
        message: 'Expected end date updated',
        data: {
          student_section_id: result.studentSectionId,
          expected_end_date: dateOnly(result.expectedEndDate),
        },
      });
    });

  studentMentors = (req: Request, res: Response, next: NextFunction): Promise<void> =>
    this.respond(res, next, async () => {
      const { student_id } = StudentMentorsSchema.parse(req.body);
      const groups = await this.companions.getStudentMentors(this.actor(req), student_id);
      res.json({
        success: true,
        data: groups.map((group) => ({
          section_id: group.sectionId,
          section_name: group.sectionName,
          section_code: group.sectionCode,
          batches: group.batches.map((batch) => ({
            student_section_id: batch.studentSectionId,
            batch_id: batch.batchId,
            batch_name: batch.batchName,
            expected_start_date: dateOnly(batch.expectedStartDate),
            expected_end_date: dateOnly(batch.expectedEndDate),
            actual_start_date: dateOnly(batch.actualStartDate),
            actual_end_date: dateOnly(batch.actualEndDate),
            status: batch.status,
          })),
          mentors: {
            personal_mentor: group.mentors.personalMentor.map(formatMentorContact),
            quality_analyst: group.mentors.qualityAnalyst.map(formatMentorContact),
            placement_officer: group.mentors.placementOfficer.map(formatMentorContact),
          },
        })),
      });
    });

  markSelfPlaced = (req: Request, res: Response, next: NextFunction): Promise<void> =>
    this.respond(res, next, async () => {
      const input = MarkSelfPlacedSchema.parse(req.body);
      const result = await this.companions.markSelfPlaced(this.actor(req), input);
      res.json({
        success: true,
        message: 'Self placed updated successfully',
        data: {
          student_id: result.studentId,
          self_placed: result.selfPlaced,
          updated_count: result.updatedCount,
        },
      });
    });

  private actor(req: Request) {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    return req.user;
  }

  private async respond(
    res: Response,
    next: NextFunction,
    handle: () => Promise<void>,
  ): Promise<void> {
    try {
      await handle();
    } catch (error) {
      if (error instanceof ZodError || error instanceof ValidationError) {
        const errors = error instanceof ZodError ? error.flatten().fieldErrors : error.errors;
        const message = error instanceof ValidationError ? error.message : 'The given data was invalid.';
        res.status(422).json({ success: false, message, errors });
        return;
      }
      if (error instanceof AppError && (error.statusCode === 404 || error.statusCode === 409)) {
        res.status(error.statusCode).json({ success: false, message: error.message, errorCode: error.errorCode });
        return;
      }
      if (error instanceof AppError && error.statusCode < 500) {
        next(error);
        return;
      }
      logger.error({ errorName: error instanceof Error ? error.name : 'UnknownError' }, 'Batch enrollment request failed');
      next(new AppError('Internal Server Error'));
    }
  }
}

