import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../../app';
import { env } from '../../config/env';
import { passwordSessionProof } from '../../shared/utils/sessionTokens';

const db = vi.hoisted(() => ({
  revoked_sessions: { findUnique: vi.fn() },
  students: { findUnique: vi.fn() },
  institution_users: { findUnique: vi.fn(), findMany: vi.fn() },
  student_sections: { findMany: vi.fn() },
  student_tickets: { findMany: vi.fn() },
}));

vi.mock('../../config/database', () => ({ prisma: db }));

const endpoint = '/api/student/tickets/list';
const staffId = 12;
const studentId = 17;
const passwordHash = 'ticket-test-password-version';
const student = { id: 17n, first_name: 'Test', last_name: 'Student', email: 'student@example.test', mobile_no: '9000000000' };
const staff = { id: 12n, first_name: 'Test', last_name: 'Staff', email: 'staff@example.test', mobile_no: null };
const ticket = {
  id: 1n,
  student_id: student.id,
  student,
  title: 'Course question',
  description: 'A question about my batch',
  status: 'Resolved',
  attachment1: 'public/student_tickets/attachments/question.pdf',
  attachment2: null,
  attachment3: null,
  attachment4: null,
  attachment5: null,
  assigned_to: null,
  assigned_by: staff.id,
  forwarded_to: staff.id,
  replied_comment: null,
  replied_by: staff.id,
  replied_on: null,
  reply_attachment1: null,
  reply_attachment2: null,
  reply_attachment3: null,
  closed_by: null,
  closed_on: null,
  created_at: new Date('2026-11-26T12:00:00Z'),
  updated_at: null,
};

function authorization(account: 'Student' | 'InstitutionUser', id: number, expiresInSeconds = 3600): string {
  const token = jwt.sign({
    sub: id,
    prv: `App\\Models\\${account}`,
    pwd: passwordSessionProof(passwordHash, env.JWT_SECRET),
  }, env.JWT_SECRET, { expiresIn: expiresInSeconds });
  return `Bearer ${token}`;
}

function mockStaffRole(name: string): void {
  db.institution_users.findUnique.mockResolvedValue({
    id: staff.id,
    status: 'Active',
    password: passwordHash,
    role: { name, status: 'Active' },
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  db.revoked_sessions.findUnique.mockResolvedValue(null);
  db.students.findUnique.mockResolvedValue({ id: student.id, status: 'Active', password: passwordHash });
  mockStaffRole('Admin');
  db.student_tickets.findMany.mockResolvedValue([]);
  db.student_sections.findMany.mockResolvedValue([{ student_id: student.id, batch: { tutor_id: staff.id } }]);
  db.institution_users.findMany.mockResolvedValue([staff]);
});

describe('GET /student/tickets/list', () => {
  it.each(['Admin', 'Team Lead'])('lists tickets and admin-page details for %s', async (role) => {
    mockStaffRole(role);
    db.student_tickets.findMany.mockResolvedValue([ticket]);

    const response = await request(app).get(endpoint).set('Authorization', authorization('InstitutionUser', staffId));

    expect(response.status).toBe(200);
    expect(db.student_tickets.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: {} }));
    expect(db.institution_users.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: { in: [staff.id] } } }));
    expect(response.body).toMatchObject({
      success: true,
      data: [{
        id: 1,
        student: { id: studentId, first_name: 'Test', last_name: 'Student' },
        tutor: { id: staffId, first_name: 'Test', last_name: 'Staff' },
        forwarded_to: staffId,
        forwarded_to_details: { id: staffId },
        replied_by_details: { id: staffId },
        closed_on: null,
      }],
    });
  });

  it.each(['Tutor', 'Placement Officer', 'Quality Analyst'])(
    'combines caller filters with the forwarding restriction for %s',
    async (role) => {
      mockStaffRole(role);

      const response = await request(app)
        .get(`${env.API_PREFIX}/student/tickets/list`)
        .query({ student_id: studentId, status: 'Open', forwarded_to: 99 })
        .set('Authorization', authorization('InstitutionUser', staffId));

      expect(response.status).toBe(200);
      expect(response.body.data).toEqual([]);
      expect(db.student_tickets.findMany).toHaveBeenCalledWith(expect.objectContaining({
        where: {
          student_id: student.id,
          status: 'Open',
          forwarded_to: 99n,
          AND: { forwarded_to: staff.id, status: { not: 'Open' } },
        },
      }));
    }
  );

  it('rejects staff outside the ticket roles', async () => {
    mockStaffRole('Sales Analyst');

    const response = await request(app).get(endpoint).set('Authorization', authorization('InstitutionUser', staffId));

    expect(response.status).toBe(403);
    expect(db.student_tickets.findMany).not.toHaveBeenCalled();
  });

  it('returns the student’s own tickets without staff contact fields', async () => {
    db.student_tickets.findMany.mockResolvedValue([ticket]);

    const response = await request(app).get(endpoint).set('Authorization', authorization('Student', studentId));

    expect(response.status).toBe(200);
    expect(db.student_tickets.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { student_id: student.id } }));
    expect(response.body.data).toEqual([expect.objectContaining({ id: 1, student_id: studentId })]);
    expect(response.body.data[0]).not.toHaveProperty('forwarded_to_details');
    expect(db.institution_users.findMany).not.toHaveBeenCalled();
  });

  it('rejects a student requesting another student’s tickets', async () => {
    const response = await request(app)
      .get(endpoint)
      .query({ student_id: 99 })
      .set('Authorization', authorization('Student', studentId));

    expect(response.status).toBe(403);
    expect(db.student_tickets.findMany).not.toHaveBeenCalled();
  });

  it('rejects malformed staff filters', async () => {
    const response = await request(app)
      .get(endpoint)
      .query({ forwarded_to: '-1', status: '' })
      .set('Authorization', authorization('InstitutionUser', staffId));

    expect(response.status).toBe(422);
    expect(response.body.errors).toHaveProperty('forwarded_to');
    expect(response.body.errors).toHaveProperty('status');
    expect(db.student_tickets.findMany).not.toHaveBeenCalled();
  });

  it('rejects requests without a session and requests with an expired session', async () => {
    const anonymous = await request(app).get(endpoint);
    const expired = await request(app).get(endpoint).set('Authorization', authorization('InstitutionUser', staffId, -1));

    expect(anonymous.status).toBe(401);
    expect(expired.status).toBe(401);
    expect(db.student_tickets.findMany).not.toHaveBeenCalled();
  });
});
