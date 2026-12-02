import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../../app';
import { env } from '../../config/env';
import { passwordSessionProof } from '../../shared/utils/sessionTokens';

const db = vi.hoisted(() => ({
  $transaction: vi.fn(),
  revoked_sessions: { findUnique: vi.fn() },
  program_section_batches: { findMany: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), updateMany: vi.fn(), count: vi.fn() },
  institution_users: { findUnique: vi.fn(), findMany: vi.fn() },
  sections: { findUnique: vi.fn() },
  student_sections: { findMany: vi.fn(), findFirst: vi.fn() },
  student_section_modules: { findMany: vi.fn() },
  students: { findMany: vi.fn() },
}));
vi.mock('../../config/database', () => ({ prisma: db }));

const staffId = 14;
const passwordVersion = 'batch-catalog-staff-password-version';

function staff(role = 'Admin'): string {
  db.institution_users.findUnique.mockResolvedValue({
    id: BigInt(staffId), status: 'Active', password: passwordVersion, role: { name: role, status: 'Active' },
  });
  const token = jwt.sign({
    sub: staffId,
    prv: 'App\\Models\\InstitutionUser',
    pwd: passwordSessionProof(passwordVersion, env.JWT_SECRET),
  }, env.JWT_SECRET, { expiresIn: '1h' });
  return `Bearer ${token}`;
}

const program = { id: 3n, code: 'WEB', name: 'Web development' };
const section = { id: 9n, code: 'BASICS', name: 'Web basics', program };
const tutor = { id: 14n, first_name: 'Mira', last_name: 'Rao', email: 'mira@example.com', mobile_no: null };
const batch = {
  id: 10n,
  section_id: 9n,
  batch_name: 'December',
  batch_type: 'Night',
  no_of_interns: 30,
  tutor_id: 14n,
  qa_id: null,
  placement_officer_id: null,
  start_date: new Date('2026-12-01'),
  end_date: new Date('2027-01-01'),
  status: 'Active',
  created_by: 5n,
  updated_by: 5n,
  created_at: null,
  updated_at: null,
  section,
  _count: { student_sections: 2 },
};

const createBody = {
  program_id: 3, section_id: '9', name: 'December', no_of_interns: '30', batch_type: 'Night',
  batch_start_date: '2026-12-01', batch_end_date: '2027-01-01', status: 'Inactive', tutor_id: 14,
};

const firstEnrollment = {
  id: 21n,
  student_id: 7n,
  status: 'Active',
  self_placed: null,
  start_date: new Date('2026-12-01'),
  end_date: new Date('2099-01-01'),
  actual_start_date: null,
  actual_end_date: null,
};
const secondEnrollment = { ...firstEnrollment, id: 22n, student_id: 8n, end_date: new Date('2025-02-01') };

function rosterStudent(id: bigint, online: boolean) {
  return {
    id, first_name: 'Ari', last_name: 'Rao', email: `student${id}@example.com`, mobile_no: '0000000000',
    status: 'Active', login_status: online ? 'active' : 'inactive',
    login_status_updated_at: new Date(Date.now() - (online ? 60_000 : 6 * 60_000)),
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  db.revoked_sessions.findUnique.mockResolvedValue(null);
  db.$transaction.mockImplementation(async (operation: (client: typeof db) => Promise<unknown>) => operation(db));
  db.program_section_batches.findMany.mockResolvedValue([batch]);
  db.program_section_batches.findFirst.mockResolvedValue(batch);
  db.program_section_batches.count.mockResolvedValue(23);
  db.program_section_batches.updateMany.mockResolvedValue({ count: 1 });
  db.institution_users.findMany.mockResolvedValue([tutor]);
  db.sections.findUnique.mockResolvedValue({ status: 'Active', program: { id: 3n, status: 'Active' } });
  db.student_sections.findMany.mockResolvedValue([]);
  db.student_sections.findFirst.mockResolvedValue(null);
  db.student_section_modules.findMany.mockResolvedValue([]);
});

describe('Laravel-compatible batch catalog', () => {
  it('requires a staff session for each of the five routes', async () => {
    const responses = await Promise.all([
      request(app).get('/api/batches'),
      request(app).post('/api/batches').send(createBody),
      request(app).put('/api/batches/10').send({ name: 'Updated' }),
      request(app).delete('/api/batches/10'),
      request(app).get('/api/student-sections/batch-students?batch_id=10'),
    ]);
    expect(responses.map(({ status }) => status)).toEqual([401, 401, 401, 401, 401]);
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(db.program_section_batches.updateMany).not.toHaveBeenCalled();
  });

  it('returns the unpaginated Laravel list shape and enrollment count', async () => {
    const result = await request(app).get('/api/batches').set('Authorization', staff());
    expect(result.status).toBe(200);
    expect(result.body).toEqual({
      success: true,
      data: [{
        id: 10, name: 'December', no_of_interns: 2, batch_type: 'Night', tutor_id: 14,
        quality_analyst_id: null, placement_officer_id: null, status: 'Active',
        batch_start_date: '2026-11-30T18:30:00.000000Z', batch_end_date: '2026-12-31T18:30:00.000000Z',
        program: { id: 3, code: 'WEB', name: 'Web development' },
        section: { id: 9, code: 'BASICS', name: 'Web basics' },
        tutor: { ...tutor, id: 14 }, quality_analyst: null, placement_officer: null,
      }],
    });
    expect(db.program_section_batches.findMany).toHaveBeenCalledWith(expect.objectContaining({
      orderBy: { id: 'desc' },
      include: expect.objectContaining({
        _count: { select: { student_sections: { where: { status: { notIn: ['Deleted', 'deleted'] } } } } },
      }),
    }));
    expect(db.program_section_batches.count).not.toHaveBeenCalled();
  });

  it('applies all filters and the staff scope together at the database', async () => {
    const response = await request(app).get('/api/v1/batches')
      .query({
        page: 3, per_page: 10, name: 'Dec', status: 'Active', batch_type: 'Night', program_id: 3,
        section_id: 9, tutor_id: 20, quality_analyst_id: 21, placement_officer_id: 22,
        batch_start_date: '2026-12-01', batch_end_date: '2027-01-01',
      }).set('Authorization', staff('Tutor'));
    expect(response.status).toBe(200);
    expect(response.body.pagination).toEqual({ current_page: 3, per_page: 10, last_page: 3, total: 23, from: 21, to: 21 });
    expect(db.program_section_batches.findMany).toHaveBeenCalledWith(expect.objectContaining({
      skip: 20, take: 10,
      where: {
        AND: [
          { status: { notIn: ['Deleted', 'deleted'] } }, { tutor_id: 14n },
          {
            batch_name: { contains: 'Dec' }, status: 'Active', batch_type: 'Night',
            section: { program_id: 3n }, section_id: 9n,
            tutor_id: 20n, qa_id: 21n, placement_officer_id: 22n,
            start_date: new Date('2026-12-01'), end_date: new Date('2027-01-01'),
          },
        ],
      },
    }));
  });

  it('returns null range markers for empty pages and rejects malformed query values', async () => {
    const authorization = staff('Placement Officer');
    db.program_section_batches.findMany.mockResolvedValue([]);
    db.program_section_batches.count.mockResolvedValue(0);
    const empty = await request(app).get('/api/batches?page=1').set('Authorization', authorization);
    expect(empty.body.pagination).toEqual({ current_page: 1, per_page: 20, last_page: 1, total: 0, from: null, to: null });
    const invalid = await request(app).get('/api/batches?section_id=abc&per_page=101&batch_start_date=2026-02-30')
      .set('Authorization', authorization);
    expect(invalid.status).toBe(422);
    expect(invalid.body.errors).toEqual(expect.objectContaining({
      section_id: expect.any(Array), per_page: expect.any(Array), batch_start_date: expect.any(Array),
    }));
  });

  it('stores the catalog fields using the authenticated actor and validates the assigned mentor', async () => {
    db.institution_users.findMany
      .mockResolvedValueOnce([{ id: 14n, role: { name: 'Tutor', status: 'Active' } }])
      .mockResolvedValueOnce([tutor]);
    db.program_section_batches.create.mockResolvedValue({ ...batch, status: 'Inactive', created_by: 14n, updated_by: 14n });
    const result = await request(app).post('/api/batches').set('Authorization', staff('Team Lead'))
      .send({ ...createBody, created_by: 987, updated_by: 987 });
    expect(result.status).toBe(201);
    expect(result.body).toMatchObject({
      success: true, message: 'Batch created successfully',
      data: { program_id: 3, section_id: 9, name: 'December', no_of_interns: 30, status: 'Inactive', created_by: 14, updated_by: 14 },
    });
    expect(db.program_section_batches.create).toHaveBeenCalledWith(expect.objectContaining({
      data: {
        section_id: 9n, batch_name: 'December', no_of_interns: 30, batch_type: 'Night',
        tutor_id: 14n, qa_id: null, placement_officer_id: null,
        start_date: new Date('2026-12-01'), end_date: new Date('2027-01-01'),
        status: 'Inactive', created_by: 14n, updated_by: 14n,
      },
    }));
  });

  it('rejects invalid dates, mismatched curriculum, and incorrect mentor roles before writing', async () => {
    const authorization = staff();
    const invalidDates = await request(app).post('/api/batches').set('Authorization', authorization)
      .send({ ...createBody, batch_end_date: '2026-11-01' });
    const invalidProgram = await request(app).post('/api/batches').set('Authorization', authorization)
      .send({ ...createBody, program_id: 5 });
    db.institution_users.findMany.mockResolvedValueOnce([{ id: 14n, role: { name: 'Admin', status: 'Active' } }]);
    const invalidMentor = await request(app).post('/api/batches').set('Authorization', authorization).send(createBody);
    expect([invalidDates.status, invalidProgram.status, invalidMentor.status]).toEqual([422, 422, 422]);
    expect(invalidDates.body.errors).toHaveProperty('batch_end_date');
    expect(invalidProgram.body.errors).toHaveProperty('program_id');
    expect(invalidMentor.body.errors).toHaveProperty('tutor_id');
    expect(db.program_section_batches.create).not.toHaveBeenCalled();
  });

  it('supports a scoped tutor edit and compares a partial date update with saved dates', async () => {
    const authorization = staff('Tutor');
    db.program_section_batches.update.mockResolvedValue({ ...batch, batch_name: 'December evening', updated_by: 14n });
    const updated = await request(app).put('/api/batches/10').set('Authorization', authorization)
      .send({ name: 'December evening', tutor_id: 14, program_id: 3, section_id: 9 });
    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({ name: 'December evening', updated_by: 14 });
    expect(db.program_section_batches.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 10n, status: { notIn: ['Deleted', 'deleted'] }, tutor_id: 14n },
    }));
    const invalidDate = await request(app).put('/api/batches/10').set('Authorization', authorization)
      .send({ batch_start_date: '2027-01-02' });
    expect(invalidDate.status).toBe(422);
    expect(invalidDate.body.errors).toHaveProperty('batch_start_date');
    const reassignment = await request(app).put('/api/batches/10').set('Authorization', authorization).send({ tutor_id: null });
    expect(reassignment.status).toBe(403);
    expect(db.program_section_batches.update).toHaveBeenCalledTimes(1);
  });

  it('retains enrollment history when an admin attempts to change the batch section', async () => {
    db.student_sections.findFirst.mockResolvedValueOnce({ id: 21n });
    const result = await request(app).put('/api/batches/10').set('Authorization', staff())
      .send({ section_id: 11, program_id: 3 });
    expect(result.status).toBe(409);
    expect(db.student_sections.findFirst).toHaveBeenCalledWith({ where: { batch_id: 10n }, select: { id: true } });
    expect(db.program_section_batches.update).not.toHaveBeenCalled();
  });

  it('soft-deletes as an admin and leaves the enrollment store untouched', async () => {
    const denied = await request(app).delete('/api/batches/10').set('Authorization', staff('Team Lead'));
    expect(denied.status).toBe(403);
    const deleted = await request(app).delete('/api/batches/10').set('Authorization', staff());
    expect(deleted.status).toBe(200);
    expect(deleted.body).toEqual({ success: true, message: 'Batch deleted successfully' });
    expect(db.program_section_batches.updateMany).toHaveBeenCalledExactlyOnceWith({
      where: { id: 10n }, data: { status: 'Deleted', updated_by: 14n },
    });
    expect(db.$transaction).not.toHaveBeenCalled();
    db.program_section_batches.updateMany.mockResolvedValueOnce({ count: 0 });
    const missing = await request(app).delete('/api/batches/11').set('Authorization', staff());
    expect(missing.body).toEqual({ success: false, message: 'Batch not found' });
    expect(missing.status).toBe(404);
  });

  it('preserves the existing Express list response fields', async () => {
    const result = await request(app).get('/api/program-section-batches').set('Authorization', staff());
    expect(result.status).toBe(200);
    expect(result.body.data[0]).toMatchObject({ batch_name: 'December', section_id: 9, start_date: '2026-12-01' });
    expect(result.body.data[0]).not.toHaveProperty('batch_type');
  });
});

describe('Laravel-compatible batch roster', () => {
  it('returns the roster with login freshness, end-date status and combined module and topic progress', async () => {
    db.program_section_batches.findFirst.mockResolvedValue({ ...batch, end_date: new Date('2025-02-01') });
    db.student_sections.findMany.mockResolvedValue([firstEnrollment, secondEnrollment]);
    db.students.findMany.mockResolvedValue([rosterStudent(7n, true), {
      ...rosterStudent(8n, false), login_status: 'active',
    }]);
    db.student_section_modules.findMany.mockResolvedValue([
      { student_section_id: 21n, student_id: 7n, status: 'Completed',
        student_section_module_topics: [{ student_id: 7n, status: 'completed' }, { student_id: 8n, status: 'completed' }] },
      { student_section_id: 21n, student_id: null, status: 'Locked', student_section_module_topics: [] },
    ]);
    const result = await request(app).get('/api/student-sections/batch-students?batch_id=10').set('Authorization', staff());
    expect(result.status).toBe(200);
    expect(result.body.batch).toMatchObject({ id: 10, name: 'December', no_of_interns: 30, section_id: 9, program_id: 3 });
    expect(result.body.students).toMatchObject([
      { student_section_id: 21, student_id: 7, login_status: true, status: 'Active',
        student_section_status: 'active', module_unlock_status: false, progress: 66.67,
        expected_start_date: '2026-11-30T18:30:00.000000Z', self_placed: null },
      { student_section_id: 22, student_id: 8, login_status: false, status: 'Completed', module_unlock_status: true, progress: 0 },
    ]);
    expect(result.body.students[0]).not.toHaveProperty('password');
    expect(db.student_sections.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { batch_id: 10n, status: { notIn: ['Deleted', 'deleted'] } },
    }));
  });

  it('filters Sales Analyst rosters by student creator before loading progress', async () => {
    db.student_sections.findMany.mockResolvedValue([firstEnrollment, secondEnrollment]);
    db.students.findMany.mockResolvedValue([rosterStudent(7n, true)]);
    const result = await request(app).get('/api/student-sections/batch-students?batch_id=10')
      .set('Authorization', staff('Sales Analyst'));
    expect(result.status).toBe(200);
    expect(result.body.students.map((student: { student_id: number }) => student.student_id)).toEqual([7]);
    expect(db.students.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: { in: [7n, 8n] }, created_by: 14n },
    }));
    expect(db.student_section_modules.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { student_section_id: { in: [21n] } },
    }));
  });

  it('scopes a roster to the assigned reviewer and validates the query ID', async () => {
    const authorization = staff('Quality Analyst');
    db.program_section_batches.findFirst.mockResolvedValueOnce(null);
    const hidden = await request(app).get('/api/student-sections/batch-students?batch_id=10').set('Authorization', authorization);
    expect(hidden.status).toBe(404);
    expect(db.program_section_batches.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 10n, qa_id: 14n, status: { notIn: ['Deleted', 'deleted'] } },
    }));
    expect(db.student_sections.findMany).not.toHaveBeenCalled();

    const invalid = await request(app).get('/api/student-sections/batch-students?batch_id=0').set('Authorization', authorization);
    expect(invalid.status).toBe(422);
    expect(invalid.body).toMatchObject({ message: 'The given data was invalid.', errors: { batch_id: expect.any(Array) } });
  });

  it('returns a generic response when persistence fails', async () => {
    db.program_section_batches.findFirst.mockRejectedValueOnce(new Error('private database detail'));
    const result = await request(app).get('/api/student-sections/batch-students?batch_id=10').set('Authorization', staff());
    expect(result.status).toBe(500);
    expect(result.body.message).toBe('Internal Server Error');
  });
});
