import { randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../app';
import { prisma } from '../../config/database';
import { env } from '../../config/env';
import { passwordSessionProof } from '../../shared/utils/sessionTokens';

const staffEndpoint = '/api/program-extensions';
const studentEndpoint = '/api/student/program-extensions';
const fixtureKey = `ext${randomBytes(5).toString('hex')}`;
const passwordProofFixture = 'extension-test-password-hash';
const audit = { created_by: 1n, updated_by: 1n };
const expiredDate = new Date('2020-02-10T00:00:00Z');

function authorization(model: 'Student' | 'InstitutionUser', id: bigint): string {
  const token = jwt.sign({
    sub: Number(id),
    prv: `App\\Models\\${model}`,
    pwd: passwordSessionProof(passwordProofFixture, env.JWT_SECRET),
  }, env.JWT_SECRET, { expiresIn: '1h' });
  return `Bearer ${token}`;
}

async function createFixtures() {
  return prisma.$transaction(async (tx) => {
    async function createStaff(role: string, tag: string) {
      const username = `${fixtureKey}-${tag}`;
      const staff = await tx.institution_users.create({
        data: {
          ...audit, first_name: 'Staff', last_name: tag, gender: 'Other', email: `${username}@example.test`, username,
          password: passwordProofFixture, role: { create: { ...audit, name: role } },
        },
      });
      return { ...staff, auth: authorization('InstitutionUser', staff.id) };
    }

    async function createStudent(tag: string, creator: bigint) {
      const username = `${fixtureKey}-${tag}`;
      const student = await tx.students.create({
        data: {
          ...audit, created_by: creator, first_name: 'Student', last_name: tag, gender: 'Other', email: `${username}@example.test`,
          username, mobile_no: '9000000000', password: passwordProofFixture, status: 'Active',
        },
      });
      return { ...student, auth: authorization('Student', student.id) };
    }

    const tutor = await createStaff('Tutor', 'tutor');
    const otherTutor = await createStaff('Tutor', 'other-tutor');
    const admin = await createStaff('Admin', 'admin');
    const sales = await createStaff('Sales Analyst', 'sales');
    const student = await createStudent('owner', sales.id);
    const otherStudent = await createStudent('other', admin.id);
    const program = await tx.programs.create({ data: { ...audit, name: fixtureKey } });
    const regular = await tx.sections.create({ data: { ...audit, name: fixtureKey, program_id: program.id } });
    const demo = await tx.sections.create({ data: { ...audit, name: `${fixtureKey}-demo`, program_id: program.id, is_demo: true } });
    const owned = await tx.program_section_batches.create({
      data: { ...audit, section_id: regular.id, batch_name: `${fixtureKey}-owned`, tutor_id: tutor.id },
    });
    const foreign = await tx.program_section_batches.create({
      data: { ...audit, section_id: regular.id, batch_name: `${fixtureKey}-foreign`, tutor_id: otherTutor.id },
    });
    const ongoing = await tx.program_section_batches.create({
      data: { ...audit, section_id: regular.id, batch_name: `${fixtureKey}-ongoing`, tutor_id: tutor.id },
    });
    const demoBatch = await tx.program_section_batches.create({
      data: { ...audit, section_id: demo.id, batch_name: `${fixtureKey}-demo`, tutor_id: tutor.id },
    });
    const enrollment = await tx.student_sections.create({
      data: { ...audit, student_id: student.id, batch_id: owned.id, end_date: expiredDate },
    });
    await tx.student_sections.createMany({
      data: [
        { ...audit, student_id: otherStudent.id, batch_id: foreign.id, end_date: expiredDate },
        { ...audit, student_id: student.id, batch_id: ongoing.id, end_date: new Date('2100-02-10T00:00:00Z') },
        { ...audit, student_id: student.id, batch_id: demoBatch.id, end_date: expiredDate },
      ],
    });

    return { tutor, otherTutor, admin, sales, student, otherStudent, program, regular, demo, owned, foreign, ongoing, demoBatch, enrollment };
  });
}

let fixtures: Awaited<ReturnType<typeof createFixtures>>;

function createStudentRequest(studentId: bigint, batchId: bigint) {
  return prisma.student_extension_requests.create({ data: { student_id: studentId, batch_id: batchId } });
}

beforeAll(async () => {
  fixtures = await createFixtures();
});

beforeEach(async () => {
  await prisma.student_extension_requests.deleteMany({ where: { student_id: { in: [fixtures.student.id, fixtures.otherStudent.id] } } });
});

afterAll(async () => {
  if (!fixtures) return;
  const { enrollment, student, otherStudent, program, regular, demo, owned, foreign, ongoing, demoBatch, admin, tutor, otherTutor, sales } = fixtures;
  await prisma.$transaction([
    prisma.student_extension_requests.deleteMany({ where: { student_id: { in: [student.id, otherStudent.id] } } }),
    prisma.program_extensions.deleteMany({ where: { student_section_id: enrollment.id, requested_by: admin.id } }),
    prisma.student_sections.deleteMany({ where: { student_id: { in: [student.id, otherStudent.id] } } }),
    prisma.program_section_batches.deleteMany({ where: { id: { in: [owned.id, foreign.id, ongoing.id, demoBatch.id] } } }),
    prisma.sections.deleteMany({ where: { id: { in: [regular.id, demo.id] } } }),
    prisma.programs.delete({ where: { id: program.id } }),
    prisma.students.deleteMany({ where: { id: { in: [student.id, otherStudent.id] } } }),
    prisma.institution_users.deleteMany({ where: { id: { in: [admin.id, tutor.id, otherTutor.id, sales.id] } } }),
    prisma.institution_roles.deleteMany({ where: { id: { in: [admin.role_id, tutor.role_id, otherTutor.role_id, sales.role_id] } } }),
  ]);
});

describe('student extension workflow', () => {
  it('requires a valid session and a positive integer batch ID', async () => {
    const { student, owned } = fixtures;
    await request(app).post(staffEndpoint).send({ batch_id: Number(owned.id) }).expect(401);
    for (const body of [{}, { batch_id: '2abc' }, { batch_id: true }, { batch_id: 0 }, { batch_id: 1.5 }]) {
      const response = await request(app).post(staffEndpoint).set('Authorization', student.auth).send(body).expect(422);
      expect(response.body.errors).toHaveProperty('batch_id');
    }
  });

  it('enforces batch ownership, non-demo enrollment, and end-date eligibility', async () => {
    const { student, foreign, demoBatch, ongoing } = fixtures;
    for (const [batch, status] of [[foreign, 403], [demoBatch, 403], [ongoing, 422]] as const) {
      await request(app).post(staffEndpoint).set('Authorization', student.auth).send({ batch_id: Number(batch.id) }).expect(status);
    }
  });

  it('uses the JWT student ID and stores one request for concurrent submissions', async () => {
    const { student, otherStudent, owned } = fixtures;
    const submit = () => request(app).post(staffEndpoint).set('Authorization', student.auth).send({
      batch_id: Number(owned.id), student_id: Number(otherStudent.id), status: 'accepted',
    });
    const responses = await Promise.all([submit(), submit(), submit()]);
    expect(responses.map(({ status }) => status).sort()).toEqual([200, 200, 201]);
    for (const response of responses) {
      expect(response.body).toMatchObject({ success: true, data: { student_id: Number(student.id), batch_id: Number(owned.id), status: 'new' } });
    }
    expect(await prisma.student_extension_requests.count({ where: { student_id: student.id, batch_id: owned.id } })).toBe(1);
  });

  it('shows only the student’s history with the portal response shape and filters', async () => {
    const { student, otherStudent, owned, foreign } = fixtures;
    const ownRequest = await createStudentRequest(student.id, owned.id);
    await createStudentRequest(otherStudent.id, foreign.id);

    const response = await request(app).get(`${env.API_PREFIX}/student/program-extensions`).set('Authorization', student.auth)
      .query({ student_id: Number(student.id), batch_id: Number(owned.id), status: 'new' }).expect(200);
    expect(response.body.data).toEqual([expect.objectContaining({
      id: Number(ownRequest.id), student: expect.objectContaining({ id: Number(student.id) }),
      batch: { id: Number(owned.id), name: owned.batch_name }, status: 'new',
    })]);
    await request(app).get(studentEndpoint).set('Authorization', student.auth).query({ student_id: Number(otherStudent.id) }).expect(403);
    await request(app).get(studentEndpoint).set('Authorization', student.auth).query({ batch_id: 'not-an-id' }).expect(422);
  });

  it('limits staff listing and dashboard counts to the permitted students or batches', async () => {
    const { admin, tutor, otherTutor, sales, student, otherStudent, owned, foreign } = fixtures;
    const ownRequest = await createStudentRequest(student.id, owned.id);
    const foreignRequest = await createStudentRequest(otherStudent.id, foreign.id);
    for (const [staff, expected] of [[tutor, ownRequest], [otherTutor, foreignRequest], [sales, ownRequest]] as const) {
      const list = await request(app).get(staffEndpoint).set('Authorization', staff.auth).expect(200);
      expect(list.body.data).toEqual([expect.objectContaining({ id: Number(expected.id) })]);
    }
    const filtered = await request(app).get(staffEndpoint).set('Authorization', admin.auth).query({ batch_id: Number(foreign.id) }).expect(200);
    expect(filtered.body.data).toEqual([expect.objectContaining({ id: Number(foreignRequest.id) })]);
    const summary = await request(app).get('/api/dashboard/admin').set('Authorization', tutor.auth).expect(200);
    expect(summary.body.data).toMatchObject({
      extension_requests: 1,
      extension_requests_by_status: { new: { count: 1, recent: [{ id: Number(ownRequest.id), batch_id: Number(owned.id) }] } },
    });
  });

  it('audits only authorized reviews, keeps the original reviewer on retry, and leaves enrollment dates intact', async () => {
    const { admin, tutor, otherTutor, sales, student, owned, enrollment } = fixtures;
    const pending = await createStudentRequest(student.id, owned.id);
    const review = (actor: string, status: string) => request(app).post(`${staffEndpoint}/${pending.id}/change-status`)
      .set('Authorization', actor).send({ status });

    await review(student.auth, 'accepted').expect(401);
    await review(sales.auth, 'accepted').expect(403);
    await review(otherTutor.auth, 'accepted').expect(404);
    await review(tutor.auth, 'completed').expect(409);
    await review(tutor.auth, 'invalid').expect(422);
    await review(tutor.auth, 'accepted').expect(200);
    const retried = await review(admin.auth, 'accepted').expect(200);
    expect(retried.body.data).toMatchObject({ status: 'accepted', updated_by: Number(tutor.id) });
    await review(admin.auth, 'rejected').expect(409);
    const complete = await review(admin.auth, 'completed').expect(200);
    expect(complete.body.data).toMatchObject({ status: 'completed', updated_by: Number(admin.id) });
    const reviewedEnrollment = await prisma.student_sections.findUniqueOrThrow({ where: { id: enrollment.id } });
    expect(reviewedEnrollment.end_date).toEqual(expiredDate);
  });

  it('serializes concurrent conflicting staff decisions', async () => {
    const { admin, tutor, student, owned } = fixtures;
    const pending = await createStudentRequest(student.id, owned.id);
    const endpoint = `${staffEndpoint}/${pending.id}/change-status`;
    const [accepted, rejected] = await Promise.all([
      request(app).post(endpoint).set('Authorization', admin.auth).send({ status: 'accepted' }),
      request(app).post(endpoint).set('Authorization', tutor.auth).send({ status: 'rejected' }),
    ]);
    expect([accepted.status, rejected.status].sort()).toEqual([200, 409]);
    const saved = await prisma.student_extension_requests.findUniqueOrThrow({ where: { id: pending.id } });
    expect(saved.status).toBe(accepted.status === 200 ? 'accepted' : 'rejected');
    expect(saved.updated_by).toBe(accepted.status === 200 ? admin.id : tutor.id);
  });

  it('preserves staff-managed creation, listing, and duration approval', async () => {
    const { admin, enrollment } = fixtures;
    const created = await request(app).post(staffEndpoint).set('Authorization', admin.auth).send({
      student_section_id: Number(enrollment.id), reason: 'Staff-managed extension', extension_months: 1,
    }).expect(201);
    const { id } = created.body.data;
    const list = await request(app).get(staffEndpoint).set('Authorization', admin.auth)
      .query({ source: 'staff', student_section_id: Number(enrollment.id) }).expect(200);
    expect(list.body.data).toEqual([expect.objectContaining({ id, status: 'Pending' })]);
    await request(app).put(`${staffEndpoint}/${id}`).set('Authorization', admin.auth).send({ status: 'Approved' }).expect(200);
    const updated = await prisma.student_sections.findUniqueOrThrow({ where: { id: enrollment.id } });
    expect(updated.end_date).toEqual(new Date('2020-03-10T00:00:00Z'));
  });
});
