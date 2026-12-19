import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { logger } from '../../../../config/logger';
import { AppError } from '../../../../shared/errors/AppError';
import { UnauthorizedError } from '../../../../shared/errors/UnauthorizedError';
import { ValidationError } from '../../../../shared/errors/ValidationError';
import {
  BatchCatalogIdSchema,
  BatchCatalogQuerySchema,
  BatchRosterQuerySchema,
  CreateBatchCatalogSchema,
  UpdateBatchCatalogSchema,
} from '../../application/dto/BatchCatalogDTO';
import { BatchCatalogUseCases } from '../../application/use-cases/batches/BatchCatalogUseCases';
import { BatchCatalogEntry } from '../../domain/repositories/IBatchRepository';

function timestamp(value: Date | null): string | null {
  return value?.toISOString().replace('Z', '000Z') ?? null;
}

function localDate(value: Date | null | undefined): string | null {
  if (!value) return null;
  return timestamp(new Date(`${value.toISOString().slice(0, 10)}T00:00:00+05:30`));
}

function batchFields({ batch }: BatchCatalogEntry) {
  return {
    id: batch.id,
    name: batch.batchName,
    batch_type: batch.batchType,
    tutor_id: batch.tutorId ?? null,
    quality_analyst_id: batch.qaId ?? null,
    placement_officer_id: batch.placementOfficerId ?? null,
    batch_start_date: localDate(batch.startDate),
    batch_end_date: localDate(batch.endDate),
    status: batch.status,
  };
}

function batchRecord(entry: BatchCatalogEntry) {
  const { batch, program, section } = entry;
  return {
    ...batchFields(entry),
    program_id: program.id,
    section_id: section.id,
    no_of_interns: batch.configuredInternCount,
    created_by: batch.createdBy,
    updated_by: batch.updatedBy,
    created_at: timestamp(batch.createdAt),
    updated_at: timestamp(batch.updatedAt),
  };
}

export class BatchCatalogController {
  constructor(private readonly catalog: BatchCatalogUseCases) {}

  index = (req: Request, res: Response, next: NextFunction): Promise<void> =>
    this.respond(res, next, async () => {
      const { entries, total, page } = await this.catalog.list(this.actor(req), BatchCatalogQuerySchema.parse(req.query));
      const data = entries.map((entry) => ({
        ...batchFields(entry),
        no_of_interns: entry.enrollmentCount,
        program: entry.program,
        section: entry.section,
        tutor: entry.tutor,
        quality_analyst: entry.qualityAnalyst,
        placement_officer: entry.placementOfficer,
      }));

      if (!page) {
        res.json({ success: true, data });
        return;
      }

      const firstIndex = (page.number - 1) * page.size;
      res.json({
        success: true,
        data,
        pagination: {
          current_page: page.number,
          last_page: Math.max(1, Math.ceil(total / page.size)),
          per_page: page.size,
          total,
          from: data.length ? firstIndex + 1 : null,
          to: data.length ? firstIndex + data.length : null,
        },
      });
    });

  store = (req: Request, res: Response, next: NextFunction): Promise<void> =>
    this.respond(res, next, async () => {
      const entry = await this.catalog.create(this.actor(req), CreateBatchCatalogSchema.parse(req.body));
      res.status(201).json({ success: true, message: 'Batch created successfully', data: batchRecord(entry) });
    });

  show = (req: Request, res: Response, next: NextFunction): Promise<void> =>
    this.respond(res, next, async () => {
      const { id } = BatchCatalogIdSchema.parse(req.params);
      const entry = await this.catalog.getById(this.actor(req), id);
      res.json({
        success: true,
        data: {
          ...batchFields(entry),
          program_id: entry.program.id,
          section_id: entry.section.id,
          no_of_interns: entry.enrollmentCount,
          created_by: entry.batch.createdBy,
          updated_by: entry.batch.updatedBy,
          created_at: timestamp(entry.batch.createdAt),
          updated_at: timestamp(entry.batch.updatedAt),
          program: entry.program,
          section: entry.section,
          tutor: entry.tutor,
          quality_analyst: entry.qualityAnalyst,
          placement_officer: entry.placementOfficer,
        },
      });
    });

  update = (req: Request, res: Response, next: NextFunction): Promise<void> =>
    this.respond(res, next, async () => {
      const { id } = BatchCatalogIdSchema.parse(req.params);
      const entry = await this.catalog.update(this.actor(req), id, UpdateBatchCatalogSchema.parse(req.body));
      res.json({ success: true, message: 'Batch updated successfully', data: batchRecord(entry) });
    });

  destroy = (req: Request, res: Response, next: NextFunction): Promise<void> =>
    this.respond(res, next, async () => {
      const { id } = BatchCatalogIdSchema.parse(req.params);
      await this.catalog.delete(this.actor(req), id);
      res.json({ success: true, message: 'Batch deleted successfully' });
    });

  roster = (req: Request, res: Response, next: NextFunction): Promise<void> =>
    this.respond(res, next, async () => {
      const { batch_id } = BatchRosterQuerySchema.parse(req.query);
      const { entry, students } = await this.catalog.roster(this.actor(req), batch_id);
      res.json({
        success: true,
        batch: {
          ...batchRecord(entry),
          program: entry.program,
          section: entry.section,
          tutor: entry.tutor,
          quality_analyst: entry.qualityAnalyst,
        },
        students: students.map(({ enrollment, status, loginStatus, progress }) => ({
          student_section_id: enrollment.id,
          student_id: enrollment.student?.id ?? null,
          first_name: enrollment.student?.firstName ?? null,
          last_name: enrollment.student?.lastName ?? null,
          email: enrollment.student?.email ?? null,
          mobile_no: enrollment.student?.mobile ?? null,
          login_status: loginStatus,
          status,
          section_id: entry.section.id,
          batch_id: entry.batch.id,
          student_section_status: enrollment.status.toLowerCase(),
          self_placed: enrollment.selfPlaced,
          module_unlock_status: !enrollment.hasLockedModules,
          expected_start_date: localDate(enrollment.startDate),
          expected_end_date: localDate(enrollment.endDate),
          actual_start_date: localDate(enrollment.actualStartDate),
          actual_end_date: localDate(enrollment.actualEndDate),
          progress,
        })),
      });
    }, 'roster');

  private actor(req: Request) {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    return req.user;
  }

  private async respond(
    res: Response,
    next: NextFunction,
    handle: () => Promise<void>,
    envelope: 'catalog' | 'roster' = 'catalog',
  ): Promise<void> {
    try {
      await handle();
    } catch (error) {
      if (error instanceof ZodError || error instanceof ValidationError) {
        const errors = error instanceof ZodError ? error.flatten().fieldErrors : error.errors;
        if (envelope === 'roster') {
          res.status(422).json({ message: 'The given data was invalid.', errors });
        } else {
          res.status(422).json({ success: false, errors });
        }
        return;
      }
      if (error instanceof AppError && error.statusCode === 404) {
        res.status(404).json({ success: false, message: error.message });
        return;
      }
      if (error instanceof AppError && error.statusCode < 500) {
        next(error);
        return;
      }
      logger.error({ errorName: error instanceof Error ? error.name : 'UnknownError' }, 'Batch catalog request failed');
      next(new AppError('Internal Server Error'));
    }
  }
}
