import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../../app';
import { env } from '../../config/env';
import { passwordSessionProof } from '../../shared/utils/sessionTokens';

const db = vi.hoisted(() => ({
  $transaction: vi.fn(),
  revoked_sessions: { findUnique: vi.fn() },
  institution_users: { findUnique: vi.fn(), findMany: vi.fn() },
  students: { findUnique: vi.fn(), findMany: vi.fn() },
  sections: { findUnique: vi.fn(), findFirst: vi.fn() },
  program_section_batches: { findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), count: vi.fn() },
  student_sections: {
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
  modules: { findMany: vi.fn() },
  student_section_modules: { findMany: vi.fn(), create: vi.fn(), deleteMany: vi.fn() },
  student_section_module_topics: { findMany: vi.fn(), createMany: vi.fn(), deleteMany: vi.fn() },
  student_topic_assessment_answers: { deleteMany: vi.fn() },
}));

vi.mock('../../config/database', () => ({ prisma: db }));

const staffId = 14;
const studentId = 7;
const passwordVersion = 'batch-enrollment-test-password-version';

function staffToken(role = 'Admin', id = staffId): string {
  db.institution_users.findUnique.mockResolvedValue({
    id: BigInt(id),
    status: 'Active',
    password: passwordVersion,
    role: { name: role, status: 'Active' },
  });
  const token = jwt.sign(
    {
      sub: id,
      prv: 'App\\Models\\InstitutionUser',
      pwd: passwordSessionProof(passwordVersion, env.JWT_SECRET),
    },
    env.JWT_SECRET,
    { expiresIn: '1h' },
  );
  return `Bearer ${token}`;
}

function studentToken(id = studentId): string {
  db.students.findUnique.mockResolvedValue({
    id: BigInt(id),
    status: 'Active',
    password: passwordVersion,
  });
  const token = jwt.sign(
    {
      sub: id,
      prv: 'App\\Models\\Student',
      pwd: passwordSessionProof(passwordVersion, env.JWT_SECRET),
    },
    env.JWT_SECRET,
    { expiresIn: '1h' },
  );
  return `Bearer ${token}`;
}

const activeStudentRow = {
  id: 7n,
  first_name: 'Ari',
  last_name: 'Rao',
  email: 'ari@example.com',
  mobile_no: '9876543210',
  date_of_birth: null,
  qualification: 'B.Tech',
  address: 'Kochi',
  profile_pic: 'profile-pics/ari.png',
  status: 'Active',
  created_by: 14n,
};

const programRef = { id: 3n, code: 'WEB', name: 'Web development' };
const sectionRef = {
  id: 9n,
  code: 'BASICS',
  name: 'Web basics',
  duration: '6',
  duration_in_months: 6,
  is_demo: false,
  status: 'Active',
  program: programRef,
};

const batchRow = {
  id: 10n,
  section_id: 9n,
  batch_name: 'December',
  batch_type: 'Night',
  no_of_interns: 30,
  tutor_id: 14n,
  qa_id: 15n,
  placement_officer_id: 16n,
  start_date: new Date('2026-12-01'),
  end_date: new Date('2027-06-01'),
  status: 'Active',
  created_by: 5n,
  updated_by: 5n,
  created_at: null,
  updated_at: null,
  section: sectionRef,
  _count: { student_sections: 1 },
};

const createdEnrollmentRow = {
  id: 51n,
  student_id: 7n,
  batch_id: 10n,
  start_date: new Date('2026-12-01'),
  end_date: new Date('2027-03-01'),
  actual_start_date: null,
  actual_end_date: null,
  status: 'Active',
  progress_percent: 0,
  self_placed: null,
  created_by: 14n,
  updated_by: 14n,
  created_at: new Date('2026-12-02T09:00:00Z'),
  updated_at: new Date('2026-12-02T09:00:00Z'),
};

const assignBody = {
  student_id: 7,
  section_id: '9',
  batch_id: 10,
  expected_start_date: '2026-12-01',
  expected_end_date: '2027-03-01',
  status: 'ACTIVE',
};

beforeEach(() => {
  vi.resetAllMocks();
  db.revoked_sessions.findUnique.mockResolvedValue(null);
  db.$transaction.mockImplementation(async (callback: (tx: typeof db) => Promise<unknown>) => callback(db));
  db.students.findUnique.mockResolvedValue(activeStudentRow);
  db.students.findMany.mockResolvedValue([activeStudentRow]);
  db.sections.findFirst.mockResolvedValue({ id: 9n });
  db.program_section_batches.findUnique.mockResolvedValue(batchRow);
  db.program_section_batches.findFirst.mockResolvedValue(batchRow);
  db.program_section_batches.findMany.mockResolvedValue([batchRow]);
  db.student_sections.findFirst.mockResolvedValue(null);
  db.student_sections.findUnique.mockResolvedValue(null);
  db.student_sections.findMany.mockResolvedValue([]);
  db.student_sections.create.mockResolvedValue(createdEnrollmentRow);
  db.student_sections.update.mockResolvedValue(createdEnrollmentRow);
  db.student_sections.updateMany.mockResolvedValue({ count: 1 });
  db.modules.findMany.mockResolvedValue([
    { id: 101n, topics: [{ id: 1001n }, { id: 1002n }] },
    { id: 102n, topics: [{ id: 1003n }] },
  ]);
  db.student_section_modules.findMany.mockResolvedValue([]);
  db.student_section_modules.create
    .mockResolvedValueOnce({ id: 201n })
    .mockResolvedValueOnce({ id: 202n });
  db.student_section_modules.deleteMany.mockResolvedValue({ count: 1 });
  db.student_section_module_topics.findMany.mockResolvedValue([]);
  db.student_section_module_topics.createMany.mockResolvedValue({ count: 1 });
  db.student_section_module_topics.deleteMany.mockResolvedValue({ count: 1 });
  db.student_topic_assessment_answers.deleteMany.mockResolvedValue({ count: 1 });
  db.institution_users.findMany.mockResolvedValue([
    { id: 14n, first_name: 'Mira', last_name: 'Rao', email: 'mira@example.com', mobile_no: '9999999999', profile_pic: null },
    { id: 15n, first_name: 'Kiran', last_name: 'Nair', email: 'kiran@example.com', mobile_no: '8888888888', profile_pic: 'profile-pics/qa.png' },
  ]);
});

describe('Batch enrollment and companion routes', () => {
  it('rejects unauthenticated requests with 401 across all new endpoints', async () => {
    const responses = await Promise.all([
      request(app).get('/api/batches/10'),
      request(app).post('/api/student-sections/assign').send(assignBody),
      request(app).delete('/api/batches/10/students/7'),
      request(app).get('/api/students/by-section?section_id=9'),
      request(app).post('/api/student-sections/update-expected-end-date').send({ student_section_id: 51, expected_end_date: '2027-04-01' }),
      request(app).post('/api/student-sections/mentors').send({ student_id: 7 }),
      request(app).post('/api/student-sections/mark-self-placed').send({ student_id: 7, self_placed: 'yes' }),
    ]);

    expect(responses.map((response) => response.status)).toEqual([401, 401, 401, 401, 401, 401, 401]);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('rejects unauthorized staff roles with 403 on assignment, removal, end-date, and self-placed routes', async () => {
    const tutorAuth = staffToken('Tutor');
    const qaAuth = staffToken('Quality Analyst');

    const responses = await Promise.all([
      request(app).post('/api/student-sections/assign').set('Authorization', tutorAuth).send(assignBody),
      request(app).delete('/api/batches/10/students/7').set('Authorization', tutorAuth),
      request(app).post('/api/student-sections/update-expected-end-date').set('Authorization', qaAuth).send({
        student_section_id: 51,
        expected_end_date: '2027-04-01',
      }),
      request(app).post('/api/student-sections/mark-self-placed').set('Authorization', qaAuth).send({
        student_id: 7,
        self_placed: 'yes',
      }),
    ]);

    expect(responses.map((response) => response.status)).toEqual([403, 403, 403, 403]);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('returns 422 on invalid input and section mismatch during assignment and removal', async () => {
    const auth = staffToken('Admin');

    const badPayload = await request(app).post('/api/student-sections/assign').set('Authorization', auth).send({
      student_id: 'abc',
      section_id: 9,
      batch_id: 10,
      status: 'pending',
    });
    expect(badPayload.status).toBe(422);
    expect(badPayload.body.errors).toEqual(expect.objectContaining({
      student_id: expect.any(Array),
      status: expect.any(Array),
    }));

    const badDateRange = await request(app).post('/api/student-sections/assign').set('Authorization', auth).send({
      ...assignBody,
      expected_start_date: '2026-12-10',
      expected_end_date: '2026-12-01',
    });
    expect(badDateRange.status).toBe(422);
    expect(badDateRange.body.errors).toHaveProperty('expected_end_date');

    const badParams = await request(app).delete('/api/batches/0/students/abc').set('Authorization', auth);
    expect(badParams.status).toBe(422);

    const mismatchedSection = await request(app).post('/api/student-sections/assign').set('Authorization', auth).send({
      ...assignBody,
      section_id: 99,
    });
    expect(mismatchedSection.status).toBe(422);
    expect(mismatchedSection.body.errors).toHaveProperty('section_id');
    expect(db.student_sections.create).not.toHaveBeenCalled();
  });

  it('returns 404 when student, batch, or active enrollment is missing or deleted', async () => {
    const auth = staffToken('Team Lead');

    db.students.findUnique.mockResolvedValueOnce({ ...activeStudentRow, status: 'Deleted' });
    const missingStudent = await request(app).post('/api/student-sections/assign').set('Authorization', auth).send(assignBody);
    expect(missingStudent.status).toBe(404);

    db.program_section_batches.findUnique.mockResolvedValueOnce(null);
    const missingBatch = await request(app).post('/api/student-sections/assign').set('Authorization', auth).send(assignBody);
    expect(missingBatch.status).toBe(404);

    db.student_sections.findMany.mockResolvedValueOnce([]);
    const missingEnrollment = await request(app).delete('/api/batches/10/students/7').set('Authorization', auth);
    expect(missingEnrollment.status).toBe(404);
  });

  it('returns 409 conflict when student already has a non-deleted enrollment in the same section', async () => {
    const auth = staffToken('Admin');
    db.student_sections.findFirst.mockResolvedValueOnce({ id: 44n });

    const res = await request(app).post('/api/student-sections/assign').set('Authorization', auth).send(assignBody);

    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({
      success: false,
      message: 'This student is already assigned to this section.',
    });
    expect(db.student_sections.create).not.toHaveBeenCalled();
  });

  it('assigns student atomically with ordered Unlocked/Locked modules and active/new topics', async () => {
    const auth = staffToken('Team Lead');

    const res = await request(app).post('/api/student-sections/assign').set('Authorization', auth).send(assignBody);

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      success: true,
      message: 'Section assigned to student successfully and modules/topics copied',
      data: expect.objectContaining({
        id: 51,
        student_id: 7,
        section_id: 9,
        batch_id: 10,
        expected_start_date: '2026-12-01',
        expected_end_date: '2027-03-01',
        status: 'active',
        created_by: 14,
        updated_by: 14,
      }),
    });
    expect(db.modules.findMany).toHaveBeenCalledWith({
      where: { section_id: 9n, status: { in: ['Active', 'active'] } },
      orderBy: [{ order: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        topics: {
          where: { status: { in: ['Active', 'active'] } },
          orderBy: [{ priority: 'asc' }, { order: 'asc' }, { id: 'asc' }],
          select: { id: true },
        },
      },
    });
    expect(db.student_section_modules.create).toHaveBeenNthCalledWith(1, {
      data: { student_id: 7n, student_section_id: 51n, module_id: 101n, status: 'Unlocked', unlock_requested: false },
    });
    expect(db.student_section_modules.create).toHaveBeenNthCalledWith(2, {
      data: { student_id: 7n, student_section_id: 51n, module_id: 102n, status: 'Locked', unlock_requested: false },
    });
    expect(db.student_section_module_topics.createMany).toHaveBeenNthCalledWith(1, {
      data: [
        { student_id: 7n, student_section_module_id: 201n, topic_id: 1001n, status: 'active', created_by: 14n },
        { student_id: 7n, student_section_module_id: 201n, topic_id: 1002n, status: 'active', created_by: 14n },
      ],
    });
    expect(db.student_section_module_topics.createMany).toHaveBeenNthCalledWith(2, {
      data: [
        { student_id: 7n, student_section_module_id: 202n, topic_id: 1003n, status: 'new', created_by: 14n },
      ],
    });
  });

  it('reactivates a soft-deleted student_sections row on the same student and batch instead of failing with P2002', async () => {
    const auth = staffToken('Admin');
    db.student_sections.findUnique.mockResolvedValueOnce({ id: 51n, status: 'deleted' });
    db.student_section_modules.findMany.mockResolvedValueOnce([{ id: 300n }]);
    db.student_section_module_topics.findMany.mockResolvedValueOnce([{ id: 400n }]);

    const res = await request(app).post('/api/student-sections/assign').set('Authorization', auth).send(assignBody);

    expect(res.status).toBe(201);
    expect(db.student_sections.create).not.toHaveBeenCalled();
    expect(db.student_topic_assessment_answers.deleteMany).toHaveBeenCalledWith({
      where: { student_topic_id: { in: [400n] } },
    });
    expect(db.student_section_module_topics.deleteMany).toHaveBeenCalledWith({
      where: { student_section_module_id: { in: [300n] } },
    });
    expect(db.student_section_modules.deleteMany).toHaveBeenCalledWith({
      where: { student_section_id: { in: [51n] } },
    });
    expect(db.student_sections.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 51n },
      data: expect.objectContaining({
        status: 'Active',
        updated_by: 14n,
      }),
    }));
  });

  it('removes student from batch by deleting answers, topics, modules, and marking student_sections deleted', async () => {
    const auth = staffToken('Admin');
    db.student_sections.findMany.mockResolvedValueOnce([{ id: 51n }]);
    db.student_section_modules.findMany.mockResolvedValueOnce([{ id: 201n }, { id: 202n }]);
    db.student_section_module_topics.findMany.mockResolvedValueOnce([{ id: 1001n }, { id: 1002n }]);

    const res = await request(app).delete('/api/batches/10/students/7').set('Authorization', auth);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      message: 'Student removed from batch successfully',
    });
    expect(db.student_topic_assessment_answers.deleteMany).toHaveBeenCalledWith({
      where: { student_topic_id: { in: [1001n, 1002n] } },
    });
    expect(db.student_section_module_topics.deleteMany).toHaveBeenCalledWith({
      where: { student_section_module_id: { in: [201n, 202n] } },
    });
    expect(db.student_section_modules.deleteMany).toHaveBeenCalledWith({
      where: { student_section_id: { in: [51n] } },
    });
    expect(db.student_sections.updateMany).toHaveBeenCalledWith({
      where: { id: { in: [51n] } },
      data: { status: 'deleted', updated_by: 14n },
    });
  });

  it('serves GET /api/batches/:id with staff scoping and supports all companion endpoints', async () => {
    const tutorAuth = staffToken('Tutor');
    const singleBatch = await request(app).get('/api/batches/10').set('Authorization', tutorAuth);
    expect(singleBatch.status).toBe(200);
    expect(singleBatch.body.data).toMatchObject({
      id: 10,
      name: 'December',
      no_of_interns: 1,
      program_id: 3,
      section_id: 9,
    });

    db.program_section_batches.findFirst.mockResolvedValueOnce(null);
    const hiddenBatch = await request(app).get('/api/batches/999').set('Authorization', tutorAuth);
    expect(hiddenBatch.status).toBe(404);

    db.student_sections.findMany.mockResolvedValueOnce([
      {
        id: 51n,
        student_id: 7n,
        batch_id: 10n,
        status: 'Active',
        start_date: new Date('2026-12-01'),
        end_date: new Date('2027-03-01'),
        actual_start_date: null,
        actual_end_date: null,
      },
    ]);
    const bySection = await request(app).get('/api/students/by-section?section_id=9').set('Authorization', staffToken('Sales Analyst'));
    expect(bySection.status).toBe(200);
    expect(bySection.body.data).toEqual([
      expect.objectContaining({
        student_section_id: 51,
        student_id: 7,
        first_name: 'Ari',
        student_section_status: 'active',
        expected_start_date: '2026-12-01',
        expected_end_date: '2027-03-01',
      }),
    ]);

    const adminAuth = staffToken('Admin');
    db.student_sections.findFirst.mockResolvedValueOnce({ id: 51n, start_date: new Date('2026-12-01') });
    db.student_sections.update.mockResolvedValueOnce({ id: 51n, end_date: new Date('2027-06-30') });
    const updatedEndDate = await request(app)
      .post('/api/student-sections/update-expected-end-date')
      .set('Authorization', adminAuth)
      .send({ student_section_id: 51, expected_end_date: '2027-06-30' });
    expect(updatedEndDate.status).toBe(200);
    expect(updatedEndDate.body).toEqual({
      success: true,
      message: 'Expected end date updated',
      data: { student_section_id: 51, expected_end_date: '2027-06-30' },
    });

    const selfPlaced = await request(app)
      .post('/api/student-sections/mark-self-placed')
      .set('Authorization', adminAuth)
      .send({ student_id: 7, self_placed: 'yes', updated_by: 999 });
    expect(selfPlaced.status).toBe(200);
    expect(db.student_sections.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: { self_placed: 'yes', updated_by: 14n },
    }));

    const studentAuth = studentToken(7);
    const forbiddenMentors = await request(app)
      .post('/api/student-sections/mentors')
      .set('Authorization', studentAuth)
      .send({ student_id: 8 });
    expect(forbiddenMentors.status).toBe(403);

    db.student_sections.findMany.mockResolvedValueOnce([
      {
        id: 51n,
        student_id: 7n,
        batch_id: 10n,
        start_date: new Date('2026-12-01'),
        end_date: new Date('2027-03-01'),
        actual_start_date: null,
        actual_end_date: null,
        status: 'Active',
        batch: {
          id: 10n,
          batch_name: 'December',
          section_id: 9n,
          tutor_id: 14n,
          qa_id: 15n,
          placement_officer_id: null,
          section: { id: 9n, name: 'Web basics', code: 'BASICS' },
        },
      },
    ]);
    const mentors = await request(app)
      .post('/api/student-sections/mentors')
      .set('Authorization', studentAuth)
      .send({ student_id: 7 });
    expect(mentors.status).toBe(200);
    expect(mentors.body.data[0]).toMatchObject({
      section_id: 9,
      section_name: 'Web basics',
      batches: [{ student_section_id: 51, batch_id: 10, batch_name: 'December', status: 'active' }],
      mentors: {
        personal_mentor: [{ id: 14, first_name: 'Mira' }],
        quality_analyst: [{ id: 15, first_name: 'Kiran' }],
        placement_officer: [],
      },
    });
  });

  it('preserves existing legacy /api/program-section-batches and /api/student-sections routes', async () => {
    const auth = staffToken('Admin');
    const legacyBatches = await request(app).get('/api/program-section-batches').set('Authorization', auth);
    const legacyEnrollments = await request(app).get('/api/student-sections').set('Authorization', auth);

    expect(legacyBatches.status).toBe(200);
    expect(legacyEnrollments.status).toBe(200);
  });
});
