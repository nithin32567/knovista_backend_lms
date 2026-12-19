import fs from 'fs';
import path from 'path';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../../app';
import { env } from '../../config/env';
import { TICKET_STORAGE_ROOT } from '../../modules/tickets/infrastructure/upload/ticketUploadMiddleware';
import { passwordSessionProof } from '../../shared/utils/sessionTokens';

const db = vi.hoisted(() => ({
  $transaction: vi.fn(),
  revoked_sessions: { findUnique: vi.fn() },
  students: { findUnique: vi.fn() },
  institution_users: { findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn() },
  student_sections: { findMany: vi.fn() },
  student_tickets: { findMany: vi.fn(), findUnique: vi.fn(), create: vi.fn(), updateMany: vi.fn() },
}));

vi.mock('../../config/database', () => ({ prisma: db }));

const listEndpoint = '/api/student/tickets/list';
const staffId = 12;
const targetStaffId = 34;
const studentId = 17;
const passwordHash = 'ticket-test-password-version';
const student = { id: 17n, first_name: 'Test', last_name: 'Student', email: 'student@example.test', mobile_no: '9000000000' };
const staff = { id: 12n, first_name: 'Test', last_name: 'Staff', email: 'staff@example.test', mobile_no: null };
const targetStaff = { id: 34n, first_name: 'Ravi', last_name: 'Tutor', email: 'ravi@example.test', mobile_no: '9876543210' };

const baseTicket = {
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

const createdFiles: string[] = [];

function authorization(account: 'Student' | 'InstitutionUser', id: number, expiresInSeconds = 3600): string {
  const token = jwt.sign({
    sub: id,
    prv: `App\\Models\\${account}`,
    pwd: passwordSessionProof(passwordHash, env.JWT_SECRET),
  }, env.JWT_SECRET, { expiresIn: expiresInSeconds });
  return `Bearer ${token}`;
}

function mockStaffRole(name: string, id: bigint = staff.id): void {
  db.institution_users.findUnique.mockResolvedValue({
    id,
    status: 'Active',
    password: passwordHash,
    role: { name, status: 'Active' },
  });
}

function recordCreatedFileFromUrl(url: string, directory: 'attachments' | 'reply_attachments' = 'reply_attachments'): string {
  const filename = decodeURIComponent(url.split('/').pop() ?? '');
  const fullPath = path.join(TICKET_STORAGE_ROOT, directory, filename);
  createdFiles.push(fullPath);
  return fullPath;
}

beforeEach(() => {
  vi.resetAllMocks();
  db.$transaction.mockImplementation(async (callback: (tx: typeof db) => Promise<unknown>) => callback(db));
  db.revoked_sessions.findUnique.mockResolvedValue(null);
  db.students.findUnique.mockResolvedValue({ id: student.id, status: 'Active', password: passwordHash });
  mockStaffRole('Admin');
  db.institution_users.findFirst.mockResolvedValue(targetStaff);
  db.student_tickets.findMany.mockResolvedValue([]);
  db.student_sections.findMany.mockResolvedValue([{ student_id: student.id, batch: { tutor_id: staff.id } }]);
  db.institution_users.findMany.mockResolvedValue([staff, targetStaff]);
});

afterEach(() => {
  for (const filePath of createdFiles.splice(0, createdFiles.length)) {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
});

describe('GET /student/tickets/list', () => {
  it.each(['Admin', 'Team Lead'])('lists tickets and admin-page details for %s', async (role) => {
    mockStaffRole(role);
    db.student_tickets.findMany.mockResolvedValue([baseTicket]);

    const response = await request(app).get(listEndpoint).set('Authorization', authorization('InstitutionUser', staffId));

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
        attachments: [`${env.APP_URL.replace(/\/$/, '')}/api/student-tickets/1/attachments/attachments/question.pdf`],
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

    const response = await request(app).get(listEndpoint).set('Authorization', authorization('InstitutionUser', staffId));

    expect(response.status).toBe(403);
    expect(db.student_tickets.findMany).not.toHaveBeenCalled();
  });

  it('returns the student’s own tickets without staff contact fields', async () => {
    db.student_tickets.findMany.mockResolvedValue([baseTicket]);

    const response = await request(app).get(listEndpoint).set('Authorization', authorization('Student', studentId));

    expect(response.status).toBe(200);
    expect(db.student_tickets.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { student_id: student.id } }));
    expect(response.body.data).toEqual([expect.objectContaining({ id: 1, student_id: studentId })]);
    expect(response.body.data[0]).not.toHaveProperty('forwarded_to_details');
    expect(db.institution_users.findMany).not.toHaveBeenCalled();
  });

  it('rejects a student requesting another student’s tickets', async () => {
    const response = await request(app)
      .get(listEndpoint)
      .query({ student_id: 99 })
      .set('Authorization', authorization('Student', studentId));

    expect(response.status).toBe(403);
    expect(db.student_tickets.findMany).not.toHaveBeenCalled();
  });

  it('rejects malformed staff filters', async () => {
    const response = await request(app)
      .get(listEndpoint)
      .query({ forwarded_to: '-1', status: '' })
      .set('Authorization', authorization('InstitutionUser', staffId));

    expect(response.status).toBe(422);
    expect(response.body.errors).toHaveProperty('forwarded_to');
    expect(response.body.errors).toHaveProperty('status');
    expect(db.student_tickets.findMany).not.toHaveBeenCalled();
  });

  it('rejects requests without a session and requests with an expired session', async () => {
    const anonymous = await request(app).get(listEndpoint);
    const expired = await request(app).get(listEndpoint).set('Authorization', authorization('InstitutionUser', staffId, -1));

    expect(anonymous.status).toBe(401);
    expect(expired.status).toBe(401);
    expect(db.student_tickets.findMany).not.toHaveBeenCalled();
  });
});

describe('POST /student/tickets', () => {
  it('creates a student ticket with attachments[] and returns authenticated URLs', async () => {
    db.student_tickets.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      ...baseTicket,
      id: 42n,
      student_id: student.id,
      title: data['title'],
      description: data['description'],
      status: 'Open',
      attachment1: data['attachment1'],
      attachment2: data['attachment2'],
      attachment3: data['attachment3'],
      attachment4: data['attachment4'],
      attachment5: data['attachment5'],
      assigned_by: null,
      forwarded_to: null,
      replied_by: null,
    }));

    const response = await request(app)
      .post('/api/student/tickets')
      .set('Authorization', authorization('Student', studentId))
      .field('student_id', String(studentId))
      .field('title', 'Need help')
      .field('description', 'Video is buffering')
      .attach('attachments[]', Buffer.from('%PDF-1.4 ticket'), {
        filename: 'screen.pdf',
        contentType: 'application/pdf',
      });

    expect(response.status).toBe(201);
    expect(db.student_tickets.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        student_id: student.id,
        title: 'Need help',
        description: 'Video is buffering',
        status: 'Open',
      }),
    }));
    const urls = response.body.data.attachments as string[];
    expect(urls).toHaveLength(1);
    expect(urls[0]).toContain('/api/student-tickets/42/attachments/attachments/');
    const savedPath = recordCreatedFileFromUrl(urls[0] ?? '', 'attachments');
    expect(fs.existsSync(savedPath)).toBe(true);
  });

  it('rejects creating a ticket for another student and cleans up uploaded files', async () => {
    const dir = path.join(TICKET_STORAGE_ROOT, 'attachments');
    const before = fs.existsSync(dir) ? fs.readdirSync(dir) : [];

    const response = await request(app)
      .post('/api/student/tickets')
      .set('Authorization', authorization('Student', studentId))
      .field('student_id', '99')
      .field('title', 'Spoofed')
      .field('description', 'Wrong owner')
      .attach('attachments[]', Buffer.from('%PDF-1.4 ticket'), {
        filename: 'temp.pdf',
        contentType: 'application/pdf',
      });

    expect(response.status).toBe(403);
    expect(db.student_tickets.create).not.toHaveBeenCalled();
    const after = fs.existsSync(dir) ? fs.readdirSync(dir) : [];
    expect(after).toEqual(before);
  });

  it('rejects unauthenticated and staff tokens', async () => {
    const anonymous = await request(app).post('/api/student/tickets').send({ title: 'Hi', description: 'Body' });
    expect(anonymous.status).toBe(401);

    const staffAttempt = await request(app)
      .post('/api/student/tickets')
      .set('Authorization', authorization('InstitutionUser', staffId))
      .send({ title: 'Hi', description: 'Body' });
    expect(staffAttempt.status).toBe(401);
  });

  it('rejects disallowed upload file types and missing required fields', async () => {
    const badFile = await request(app)
      .post('/api/student/tickets')
      .set('Authorization', authorization('Student', studentId))
      .field('title', 'Bad')
      .field('description', 'Upload')
      .attach('attachments[]', Buffer.from('<svg></svg>'), {
        filename: 'xss.svg',
        contentType: 'image/svg+xml',
      });
    expect(badFile.status).toBe(422);

    const emptyFields = await request(app)
      .post('/api/student/tickets')
      .set('Authorization', authorization('Student', studentId))
      .send({ title: '   ', description: '' });
    expect(emptyFields.status).toBe(422);
  });
});

describe('POST /student-tickets/:id/assign', () => {
  it('forwards an open ticket and uses authenticated user as assigned_by', async () => {
    const assignedTicket = {
      ...baseTicket,
      status: 'In Progress',
      forwarded_to: targetStaff.id,
      assigned_by: staff.id,
    };
    db.student_tickets.findUnique
      .mockResolvedValueOnce({ id: 1n, status: 'Open' })
      .mockResolvedValueOnce(assignedTicket);
    db.student_tickets.updateMany.mockResolvedValue({ count: 1 });

    const response = await request(app)
      .post('/api/student-tickets/1/assign')
      .set('Authorization', authorization('InstitutionUser', staffId))
      .send({ forwarded_to: targetStaffId, assigned_by: 999 });

    expect(response.status).toBe(200);
    expect(db.student_tickets.updateMany).toHaveBeenCalledWith({
      where: { id: 1n, status: { notIn: ['Closed', 'Resolved'] } },
      data: {
        forwarded_to: targetStaff.id,
        assigned_by: staff.id,
        status: 'In Progress',
      },
    });
    expect(response.body).toMatchObject({
      success: true,
      message: 'Ticket forwarded successfully',
      data: {
        ticket: { id: 1, status: 'In Progress', forwarded_to: targetStaffId, assigned_by: staffId },
        forwarded_to_details: { id: targetStaffId, first_name: 'Ravi' },
      },
    });
  });

  it('rejects non-admin roles from assigning tickets', async () => {
    mockStaffRole('Tutor');

    const response = await request(app)
      .post('/api/student-tickets/1/assign')
      .set('Authorization', authorization('InstitutionUser', staffId))
      .send({ forwarded_to: targetStaffId });

    expect(response.status).toBe(403);
    expect(db.student_tickets.updateMany).not.toHaveBeenCalled();
  });

  it('rejects assigning to inactive or missing staff', async () => {
    db.institution_users.findFirst.mockResolvedValue(null);

    const response = await request(app)
      .post('/api/student-tickets/1/assign')
      .set('Authorization', authorization('InstitutionUser', staffId))
      .send({ forwarded_to: 999 });

    expect(response.status).toBe(422);
    expect(response.body.errors).toHaveProperty('forwarded_to');
  });

  it('rejects assigning a closed or resolved ticket', async () => {
    db.student_tickets.findUnique.mockResolvedValue({ id: 1n, status: 'Closed' });

    const response = await request(app)
      .post('/api/student-tickets/1/assign')
      .set('Authorization', authorization('InstitutionUser', staffId))
      .send({ forwarded_to: targetStaffId });

    expect(response.status).toBe(400);
    expect(db.student_tickets.updateMany).not.toHaveBeenCalled();
  });
});

describe('POST /student-tickets/:id/reply', () => {
  it('saves reply with attachment, resolves ticket, and ignores spoofed replied_by', async () => {
    const existing = { ...baseTicket, status: 'In Progress', forwarded_to: targetStaff.id };
    mockStaffRole('Tutor', targetStaff.id);
    db.student_tickets.findUnique
      .mockResolvedValueOnce(existing)
      .mockResolvedValueOnce({ id: 1n, status: 'In Progress' })
      .mockImplementationOnce(async () => ({
        ...existing,
        status: 'Resolved',
        replied_comment: 'Resolved your issue',
        replied_by: targetStaff.id,
        replied_on: new Date('2026-12-19T05:00:00Z'),
        reply_attachment1: db.student_tickets.updateMany.mock.calls[0]?.[0]?.data?.reply_attachment1 ?? null,
      }));
    db.student_tickets.updateMany.mockResolvedValue({ count: 1 });

    const response = await request(app)
      .post('/api/student-tickets/1/reply')
      .set('Authorization', authorization('InstitutionUser', targetStaffId))
      .field('replied_comment', 'Resolved your issue')
      .field('replied_by', '999')
      .attach('reply_attachment1', Buffer.from('%PDF-1.4 test'), {
        filename: 'answer.pdf',
        contentType: 'application/pdf',
      });

    expect(response.status).toBe(200);
    expect(db.student_tickets.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 1n, status: { not: 'Closed' } },
      data: expect.objectContaining({
        replied_comment: 'Resolved your issue',
        replied_by: targetStaff.id,
        status: 'Resolved',
      }),
    }));
    const attachmentUrls = response.body.data.reply_attachments as string[];
    expect(attachmentUrls).toHaveLength(1);
    const savedPath = recordCreatedFileFromUrl(attachmentUrls[0] ?? '');
    expect(fs.existsSync(savedPath)).toBe(true);
  });

  it('rejects disallowed upload file types', async () => {
    const response = await request(app)
      .post('/api/student-tickets/1/reply')
      .set('Authorization', authorization('InstitutionUser', staffId))
      .field('replied_comment', 'Bad attachment')
      .attach('reply_attachment1', Buffer.from('<svg></svg>'), {
        filename: 'evil.svg',
        contentType: 'image/svg+xml',
      });

    expect(response.status).toBe(422);
    expect(db.student_tickets.updateMany).not.toHaveBeenCalled();
  });

  it('cleans up uploaded files when validation fails', async () => {
    const replyDir = path.join(TICKET_STORAGE_ROOT, 'reply_attachments');
    const before = fs.existsSync(replyDir) ? fs.readdirSync(replyDir) : [];

    const response = await request(app)
      .post('/api/student-tickets/1/reply')
      .set('Authorization', authorization('InstitutionUser', staffId))
      .field('replied_comment', '   ')
      .attach('reply_attachment1', Buffer.from('%PDF-1.4 test'), {
        filename: 'temp.pdf',
        contentType: 'application/pdf',
      });

    expect(response.status).toBe(422);
    const after = fs.existsSync(replyDir) ? fs.readdirSync(replyDir) : [];
    expect(after).toEqual(before);
  });

  it('rejects tutor replying to ticket forwarded to someone else', async () => {
    mockStaffRole('Tutor', targetStaff.id);
    db.student_tickets.findUnique.mockResolvedValue({ ...baseTicket, status: 'In Progress', forwarded_to: 999n });

    const response = await request(app)
      .post('/api/student-tickets/1/reply')
      .set('Authorization', authorization('InstitutionUser', targetStaffId))
      .send({ replied_comment: 'Not mine' });

    expect(response.status).toBe(403);
    expect(db.student_tickets.updateMany).not.toHaveBeenCalled();
  });
});

describe('POST /student-tickets/close', () => {
  it('closes a ticket using authenticated user as closed_by', async () => {
    db.student_tickets.findUnique.mockResolvedValue({ id: 1n, status: 'Resolved' });
    db.student_tickets.updateMany.mockResolvedValue({ count: 1 });

    const response = await request(app)
      .post('/api/student-tickets/close')
      .set('Authorization', authorization('InstitutionUser', staffId))
      .send({ ticket_id: 1, closed_by: 999 });

    expect(response.status).toBe(200);
    expect(db.student_tickets.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 1n, status: { not: 'Closed' } },
      data: expect.objectContaining({
        status: 'Closed',
        closed_by: staff.id,
      }),
    }));
    expect(response.body).toMatchObject({
      success: true,
      message: 'Ticket closed successfully',
      data: { id: 1, status: 'Closed', closed_by: staffId },
    });
  });

  it('rejects closing an already closed ticket', async () => {
    db.student_tickets.findUnique.mockResolvedValue({ id: 1n, status: 'Closed' });

    const response = await request(app)
      .post('/api/student-tickets/close')
      .set('Authorization', authorization('InstitutionUser', staffId))
      .send({ ticket_id: 1 });

    expect(response.status).toBe(400);
    expect(db.student_tickets.updateMany).not.toHaveBeenCalled();
  });

  it('rejects unauthorized roles from closing tickets', async () => {
    mockStaffRole('Tutor');

    const response = await request(app)
      .post('/api/student-tickets/close')
      .set('Authorization', authorization('InstitutionUser', staffId))
      .send({ ticket_id: 1 });

    expect(response.status).toBe(403);
    expect(db.student_tickets.updateMany).not.toHaveBeenCalled();
  });
});

describe('GET /student-tickets/:id/attachments/:directory/:filename', () => {
  it('streams reply attachment with private security headers to authorized users', async () => {
    const filename = `reply-1-test-${Date.now()}.pdf`;
    const filePath = path.join(TICKET_STORAGE_ROOT, 'reply_attachments', filename);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, '%PDF-1.4 ticket-reply');
    createdFiles.push(filePath);

    db.student_tickets.findUnique.mockResolvedValue({
      ...baseTicket,
      status: 'Resolved',
      reply_attachment1: `student_tickets/reply_attachments/${filename}`,
    });

    const response = await request(app)
      .get(`/api/student-tickets/1/attachments/reply_attachments/${filename}`)
      .set('Authorization', authorization('Student', studentId));

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toContain('application/pdf');
    expect(response.headers['content-disposition']).toBe('attachment');
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['cache-control']).toBe('private, no-store');
  });

  it('blocks anonymous requests and other students', async () => {
    db.student_tickets.findUnique.mockResolvedValue(baseTicket);

    const anonymous = await request(app).get('/api/student-tickets/1/attachments/attachments/question.pdf');
    expect(anonymous.status).toBe(401);

    db.students.findUnique.mockResolvedValue({ id: 99n, status: 'Active', password: passwordHash });
    const otherStudent = await request(app)
      .get('/api/student-tickets/1/attachments/attachments/question.pdf')
      .set('Authorization', authorization('Student', 99));
    expect(otherStudent.status).toBe(403);
  });

  it('rejects unreferenced filenames and invalid directory', async () => {
    db.student_tickets.findUnique.mockResolvedValue(baseTicket);

    const unreferenced = await request(app)
      .get('/api/student-tickets/1/attachments/attachments/secret.pdf')
      .set('Authorization', authorization('InstitutionUser', staffId));
    expect(unreferenced.status).toBe(404);

    const badDir = await request(app)
      .get('/api/student-tickets/1/attachments/other/question.pdf')
      .set('Authorization', authorization('InstitutionUser', staffId));
    expect(badDir.status).toBe(422);
  });
});
