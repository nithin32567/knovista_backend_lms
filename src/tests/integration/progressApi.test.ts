import { beforeEach, describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import { app } from '../../app';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import { passwordSessionProof } from '../../shared/utils/sessionTokens';

const db = vi.hoisted(() => ({
  students: { findUnique: vi.fn(), findMany: vi.fn() },
  institution_users: { findUnique: vi.fn() },
  student_sections: { findFirst: vi.fn() },
  revoked_sessions: { findUnique: vi.fn(), upsert: vi.fn(), deleteMany: vi.fn() },
  student_section_modules: { findFirst: vi.fn(), findMany: vi.fn(), count: vi.fn(), updateMany: vi.fn() },
  student_section_module_topics: { updateMany: vi.fn() },
  $transaction: vi.fn(),
}));

vi.mock('../../config/database', () => ({ prisma: db }));

const passwordHash = 'test-password-version';
const authorization = (id: number, account: 'Student' | 'InstitutionUser') => {
  const token = jwt.sign(
    { sub: id, prv: `App\\Models\\${account}`, pwd: passwordSessionProof(passwordHash, env.JWT_SECRET) },
    env.JWT_SECRET,
    { expiresIn: '1h' },
  );
  return `Bearer ${token}`;
};

beforeEach(() => {
  vi.resetAllMocks();
  db.revoked_sessions.findUnique.mockResolvedValue(null);
});

describe('Progress and Evaluation API Integration Tests', () => {
  it('POST /api/v1/student-section-topics/complete should reject unauthorized requests with 401', async () => {
    const res = await request(app)
      .post('/api/v1/student-section-topics/complete')
      .send({ student_topic_id: 1 });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('POST /api/v1/student-sections/request-unlock-next-module requires a student session', async () => {
    const res = await request(app)
      .post('/api/v1/student-sections/request-unlock-next-module')
      .send({});

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);

  });

  it('GET /api/v1/student-sections/module-unlock-requests should reject unauthorized requests with 401', async () => {
    const res = await request(app).get('/api/v1/student-sections/module-unlock-requests');

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('POST /api/v1/student-sections/approve-module-unlock should reject unauthorized requests with 401', async () => {
    const res = await request(app)
      .post('/api/v1/student-sections/approve-module-unlock')
      .send({
        student_id: 10,
        section_id: 1,
        student_section_id: 2,
        module_id: 3,
      });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('POST /api/v1/student-sections/complete-course should reject unauthorized requests with 401', async () => {
    const res = await request(app)
      .post('/api/v1/student-sections/complete-course')
      .send({ student_section_id: 2 });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('GET /api/v1/performances should reject unauthorized requests with 401', async () => {
    const res = await request(app).get('/api/v1/performances');

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('POST /api/v1/performances should reject unauthorized requests with 401', async () => {
    const res = await request(app)
      .post('/api/v1/performances')
      .send({
        student_section_module_id: 1,
        performance: 'excellent',
      });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('GET /api/v1/performances/:id should reject unauthorized requests with 401', async () => {
    const res = await request(app).get('/api/v1/performances/1');

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('DELETE /api/v1/performances/:id should reject unauthorized requests with 401', async () => {
    const res = await request(app).delete('/api/v1/performances/1');

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('GET /api/v1/students/completed-modules should reject unauthorized requests with 401', async () => {
    const res = await request(app).get('/api/v1/students/completed-modules?student_id=10');

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('allows students to read their own module performance', async () => {
    db.students.findUnique.mockResolvedValue({ id: 12n, status: 'Active', password: passwordHash });
    db.student_sections.findFirst.mockResolvedValue(null);

    const response = await request(app)
      .get('/api/v1/students/12/module-performance')
      .set('Authorization', authorization(12, 'Student'));

    expect(response.status).toBe(200);
    expect(response.body.student.id).toBe(12);
  });

  it('keeps module performance private to the student', async () => {
    db.students.findUnique.mockResolvedValue({ id: 12n, status: 'Active', password: passwordHash });

    const response = await request(app)
      .get('/api/v1/students/13/module-performance')
      .set('Authorization', authorization(12, 'Student'));

    expect(response.status).toBe(403);
    expect(db.student_sections.findFirst).not.toHaveBeenCalled();
  });

  it('limits tutor approval lookup to the tutor’s assigned batch', async () => {
    db.institution_users.findUnique.mockResolvedValue({
      id: 5n, status: 'Active', password: passwordHash, role: { name: 'Tutor', status: 'Active' },
    });
    db.$transaction.mockImplementation(async (work: (tx: typeof db) => Promise<unknown>) => work(db));
    db.student_section_modules.findFirst.mockResolvedValue(null);

    const response = await request(app)
      .post('/api/v1/student-sections/approve-module-unlock')
      .set('Authorization', authorization(5, 'InstitutionUser'))
      .send({ student_id: 12, section_id: 2, student_section_id: 3, module_id: 4 });

    expect(response.status).toBe(404);
    expect(db.student_section_modules.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        student_section: expect.objectContaining({ student_id: 12n, batch: { tutor_id: 5n, section_id: 2n } }),
      }),
    }));
    expect(db.student_section_modules.updateMany).not.toHaveBeenCalled();
  });

  it('lists module unlock requests with admin portal contract and keyword/login_status filters', async () => {
    db.institution_users.findUnique.mockResolvedValue({
      id: 1n, status: 'Active', password: passwordHash, role: { name: 'Admin', status: 'Active' },
    });
    db.students.findMany
      .mockResolvedValueOnce([{ id: 12n }])
      .mockResolvedValueOnce([
        {
          id: 12n,
          first_name: 'Asha',
          last_name: 'Menon',
          email: 'asha@example.com',
          mobile_no: '9876543210',
          login_status: 'active',
        },
      ]);
    db.student_section_modules.count.mockResolvedValue(1);
    const requestedAt = new Date('2026-12-10T09:00:00.000Z');
    db.student_section_modules.findMany.mockResolvedValue([
      {
        id: 77n,
        student_section_id: 31n,
        module_id: 102n,
        status: 'pending',
        unlock_requested: true,
        unlock_requested_by: 12n,
        unlock_requested_at: requestedAt,
        unlocked_by: null,
        unlocked_at: null,
        module: { id: 102n, name: 'Module 2', order: 2 },
        student_section: {
          student_id: 12n,
          batch_id: 9n,
          batch: {
            batch_name: 'Batch Alpha',
            section_id: 4n,
            section: {
              id: 4n,
              name: 'Full Stack',
              code: 'FS-101',
              program: { id: 2n, name: 'Web Engineering', code: 'WE-01' },
            },
          },
        },
      },
    ]);

    const response = await request(app)
      .get('/api/v1/student-sections/module-unlock-requests?keyword=asha&login_status=true')
      .set('Authorization', authorization(1, 'InstitutionUser'));

    expect({ status: response.status, body: response.body }).toEqual({
      status: 200,
      body: expect.objectContaining({ success: true }),
    });
    expect(db.students.findMany).toHaveBeenNthCalledWith(1, {
      where: expect.objectContaining({
        login_status: 'active',
        OR: expect.arrayContaining([
          { first_name: { contains: 'asha' } },
          { email: { contains: 'asha' } },
        ]),
      }),
      select: { id: true },
    });
    expect(response.body.data).toEqual([
      expect.objectContaining({
        student_section_module_id: 77,
        student_section_id: 31,
        unlock_requested_at: requestedAt.toISOString(),
        student: {
          id: 12,
          first_name: 'Asha',
          last_name: 'Menon',
          email: 'asha@example.com',
          mobile_no: '9876543210',
          login_status: true,
        },
        program: {
          id: 2,
          name: 'Web Engineering',
          code: 'WE-01',
        },
        batch: {
          id: 9,
          name: 'Batch Alpha',
        },
        section: {
          id: 4,
          name: 'Full Stack',
          code: 'FS-101',
        },
        module_to_unlock: {
          id: 102,
          name: 'Module 2',
          priority: 2,
        },
      }),
    ]);
    expect(response.body.pagination).toEqual({
      current_page: 1,
      last_page: 1,
      per_page: 50,
      total: 1,
      from: 1,
      to: 1,
    });
  });

  it('approves module unlock and completes previous module topics', async () => {
    db.institution_users.findUnique.mockResolvedValue({
      id: 5n, status: 'Active', password: passwordHash, role: { name: 'Tutor', status: 'Active' },
    });
    db.$transaction.mockImplementation(async (work: (tx: typeof db) => Promise<unknown>) => work(db));
    db.student_section_modules.findFirst.mockResolvedValue({ id: 77n });
    db.student_section_modules.updateMany.mockResolvedValue({ count: 1 });
    db.student_section_module_topics.updateMany.mockResolvedValue({ count: 2 });
    db.student_section_modules.findMany.mockResolvedValue([
      { id: 76n, module: { order: 1 } },
      { id: 77n, module: { order: 2 } },
    ]);

    const response = await request(app)
      .post('/api/v1/student-sections/approve-module-unlock')
      .set('Authorization', authorization(5, 'InstitutionUser'))
      .send({ student_id: 12, section_id: 2, student_section_id: 31, module_id: 102 });

    expect({ status: response.status, body: response.body }).toEqual({
      status: 200,
      body: expect.objectContaining({ success: true }),
    });
    expect(db.student_section_modules.updateMany).toHaveBeenCalledWith({
      where: { id: 76n, status: { not: 'completed' } },
      data: { status: 'completed' },
    });
    expect(db.student_section_module_topics.updateMany).toHaveBeenCalledWith({
      where: { student_section_module_id: 76n, student_id: 12n, status: { not: 'completed' } },
      data: { status: 'completed' },
    });
  });

  it('rejects unlock request when student_id does not match authenticated student', async () => {
    db.students.findUnique.mockResolvedValue({ id: 12n, status: 'Active', password: passwordHash });

    const response = await request(app)
      .post('/api/v1/student-sections/request-unlock-next-module')
      .set('Authorization', authorization(12, 'Student'))
      .send({ student_id: 99, program_id: 2, section_id: 4, next_module_id: 102 });

    expect(response.status).toBe(403);
    expect(response.body.success).toBe(false);
  });

  it('requires a new login after the password changes', async () => {
    db.students.findUnique.mockResolvedValue({ id: 12n, status: 'Active', password: 'new-password-version' });

    const response = await request(app)
      .get('/api/v1/students/12/module-performance')
      .set('Authorization', authorization(12, 'Student'));

    expect(response.status).toBe(401);
  });

  it('rejects a session after logout', async () => {
    db.students.findUnique.mockResolvedValue({ id: 12n, status: 'Active', password: passwordHash });
    db.$transaction.mockResolvedValue([]);
    const bearer = authorization(12, 'Student');

    const logout = await request(app).post('/api/v1/student/logout').set('Authorization', bearer);
    expect(logout.status).toBe(204);
    expect(db.revoked_sessions.upsert).toHaveBeenCalledOnce();

    db.revoked_sessions.findUnique.mockResolvedValue({ expires_at: new Date(Date.now() + 60_000) });
    const response = await request(app)
      .get('/api/v1/students/12/module-performance')
      .set('Authorization', bearer);
    expect(response.status).toBe(401);
  });

});
