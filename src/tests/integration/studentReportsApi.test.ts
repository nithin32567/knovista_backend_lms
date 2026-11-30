import { passwordSessionProof } from '../../shared/utils/sessionTokens';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { app } from '../../app';
import { env } from '../../config/env';
import { prisma } from '../../config/database';

describe('Student Reports API Integration Tests', () => {
  const uniqueSuffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;

  let tutorRoleId: bigint;
  let instructorRoleId: bigint;
  let createdInstructorRole = false;
  let staffRoleId: bigint;
  let createdStaffRole = false;
  let tutorUserId: bigint;
  let otherTutorUserId: bigint;
  let instructorUserId: bigint;
  let staffUserId: bigint;
  let studentId: bigint;
  let otherStudentId: bigint;
  let programId: bigint;
  let sectionId: bigint;
  let batchId: bigint;
  let instructorBatchId: bigint;
  let reportHeadId: bigint;
  let createdReportId: number;

  let studentToken: string;
  let adminToken: string;
  let tutorToken: string;
  let otherTutorToken: string;
  let instructorToken: string;
  let staffToken: string;

  beforeAll(async () => {
    const existingTutorRole = await prisma.institution_roles.findFirst({
      where: { name: 'Tutor' },
    });
    if (existingTutorRole) {
      tutorRoleId = existingTutorRole.id;
    } else {
      const createdRole = await prisma.institution_roles.create({
        data: {
          name: 'Tutor',
          status: 'Active',
          created_by: BigInt(1),
          updated_by: BigInt(1),
        },
      });
      tutorRoleId = createdRole.id;
    }

    const existingInstructorRole = await prisma.institution_roles.findFirst({
      where: { name: 'Instructor' },
    });
    if (existingInstructorRole) {
      instructorRoleId = existingInstructorRole.id;
    } else {
      const createdRole = await prisma.institution_roles.create({
        data: {
          name: 'Instructor',
          status: 'Active',
          created_by: BigInt(1),
          updated_by: BigInt(1),
        },
      });
      instructorRoleId = createdRole.id;
      createdInstructorRole = true;
    }

    const existingStaffRole = await prisma.institution_roles.findFirst({
      where: { name: 'Staff' },
    });
    if (existingStaffRole) {
      staffRoleId = existingStaffRole.id;
    } else {
      const createdRole = await prisma.institution_roles.create({
        data: {
          name: 'Staff',
          status: 'Active',
          created_by: BigInt(1),
          updated_by: BigInt(1),
        },
      });
      staffRoleId = createdRole.id;
      createdStaffRole = true;
    }

    const [tutorUser, otherTutor, instructorUser, staffUser, student, otherStudent, program] =
      await Promise.all([
        prisma.institution_users.create({
          data: {
            role_id: tutorRoleId,
            first_name: 'Report',
            last_name: 'Tutor',
            gender: 'Other',
            email: `report.tutor.${uniqueSuffix}@knovista.com`,
            username: `reporttutor_${uniqueSuffix}`,
            password: 'hashed-password-placeholder',
            status: 'Active',
            created_by: BigInt(1),
            updated_by: BigInt(1),
          },
        }),
        prisma.institution_users.create({
          data: {
            role_id: tutorRoleId,
            first_name: 'Other',
            last_name: 'Tutor',
            gender: 'Other',
            email: `report.othertutor.${uniqueSuffix}@knovista.com`,
            username: `reportothertutor_${uniqueSuffix}`,
            password: 'hashed-password-placeholder',
            status: 'Active',
            created_by: BigInt(1),
            updated_by: BigInt(1),
          },
        }),
        prisma.institution_users.create({
          data: {
            role_id: instructorRoleId,
            first_name: 'Report',
            last_name: 'Instructor',
            gender: 'Other',
            email: `report.instructor.${uniqueSuffix}@knovista.com`,
            username: `reportinstructor_${uniqueSuffix}`,
            password: 'hashed-password-placeholder',
            status: 'Active',
            created_by: BigInt(1),
            updated_by: BigInt(1),
          },
        }),
        prisma.institution_users.create({
          data: {
            role_id: staffRoleId,
            first_name: 'Report',
            last_name: 'Staff',
            gender: 'Other',
            email: `report.staff.${uniqueSuffix}@knovista.com`,
            username: `reportstaff_${uniqueSuffix}`,
            password: 'hashed-password-placeholder',
            status: 'Active',
            created_by: BigInt(1),
            updated_by: BigInt(1),
          },
        }),
        prisma.students.create({
          data: {
            first_name: 'Report',
            last_name: 'Student',
            gender: 'Other',
            mobile_no: '9100011111',
            email: `report.student.${uniqueSuffix}@knovista.com`,
            username: `reportstudent_${uniqueSuffix}`,
            password: 'hashed-password-placeholder',
            status: 'Active',
            created_by: BigInt(1),
            updated_by: BigInt(1),
          },
        }),
        prisma.students.create({
          data: {
            first_name: 'Other',
            last_name: 'Student',
            gender: 'Other',
            mobile_no: '9100022222',
            email: `report.otherstudent.${uniqueSuffix}@knovista.com`,
            username: `reportotherstudent_${uniqueSuffix}`,
            password: 'hashed-password-placeholder',
            status: 'Active',
            created_by: BigInt(1),
            updated_by: BigInt(1),
          },
        }),
        prisma.programs.create({
          data: {
            code: `SRP-${uniqueSuffix}`,
            name: `Report Test Program ${uniqueSuffix}`,
            status: 'Active',
            created_by: BigInt(1),
            updated_by: BigInt(1),
          },
        }),
      ]);

    tutorUserId = tutorUser.id;
    otherTutorUserId = otherTutor.id;
    instructorUserId = instructorUser.id;
    staffUserId = staffUser.id;
    studentId = student.id;
    otherStudentId = otherStudent.id;
    programId = program.id;

    const section = await prisma.sections.create({
      data: {
        program_id: programId,
        code: `SRS-${uniqueSuffix}`,
        name: `Report Test Section ${uniqueSuffix}`,
        status: 'Active',
        created_by: BigInt(1),
        updated_by: BigInt(1),
      },
    });
    sectionId = section.id;

    const [batch, instructorBatch, reportHead] = await Promise.all([
      prisma.program_section_batches.create({
        data: {
          section_id: sectionId,
          batch_name: `Report Batch ${uniqueSuffix}`,
          tutor_id: tutorUserId,
          status: 'Active',
          created_by: BigInt(1),
          updated_by: BigInt(1),
        },
      }),
      prisma.program_section_batches.create({
        data: {
          section_id: sectionId,
          batch_name: `Report Instructor Batch ${uniqueSuffix}`,
          tutor_id: instructorUserId,
          status: 'Active',
          created_by: BigInt(1),
          updated_by: BigInt(1),
        },
      }),
      prisma.student_report_heads.create({
        data: {
          name: `Discipline Warning ${uniqueSuffix}`,
          status: 'active',
          created_by: BigInt(1),
          updated_by: BigInt(1),
        },
      }),
    ]);

    batchId = batch.id;
    instructorBatchId = instructorBatch.id;
    reportHeadId = reportHead.id;

    await prisma.student_sections.createMany({
      data: [
        {
          student_id: studentId,
          batch_id: batchId,
          status: 'Active',
          created_by: BigInt(1),
          updated_by: BigInt(1),
        },
        {
          student_id: otherStudentId,
          batch_id: instructorBatchId,
          status: 'Active',
          created_by: BigInt(1),
          updated_by: BigInt(1),
        },
      ],
    });

    const admin = await prisma.institution_users.findUniqueOrThrow({
      where: { id: 1n },
      select: { password: true },
    });
    const fixtureProof = passwordSessionProof('hashed-password-placeholder', env.JWT_SECRET);

    studentToken = jwt.sign(
      { pwd: fixtureProof, sub: Number(studentId), prv: 'App\\Models\\Student' },
      env.JWT_SECRET,
      { expiresIn: '1h' },
    );
    adminToken = jwt.sign(
      {
        pwd: passwordSessionProof(admin.password, env.JWT_SECRET),
        sub: 1,
        prv: 'App\\Models\\InstitutionUser',
        role: 'Admin',
      },
      env.JWT_SECRET,
      { expiresIn: '1h' },
    );
    tutorToken = jwt.sign(
      { pwd: fixtureProof, sub: Number(tutorUserId), prv: 'App\\Models\\InstitutionUser', role: 'Tutor' },
      env.JWT_SECRET,
      { expiresIn: '1h' },
    );
    otherTutorToken = jwt.sign(
      { pwd: fixtureProof, sub: Number(otherTutorUserId), prv: 'App\\Models\\InstitutionUser', role: 'Tutor' },
      env.JWT_SECRET,
      { expiresIn: '1h' },
    );
    instructorToken = jwt.sign(
      { pwd: fixtureProof, sub: Number(instructorUserId), prv: 'App\\Models\\InstitutionUser', role: 'Instructor' },
      env.JWT_SECRET,
      { expiresIn: '1h' },
    );
    staffToken = jwt.sign(
      { pwd: fixtureProof, sub: Number(staffUserId), prv: 'App\\Models\\InstitutionUser', role: 'Staff' },
      env.JWT_SECRET,
      { expiresIn: '1h' },
    );
  });

  afterAll(async () => {
    await prisma.student_reports.deleteMany({
      where: { student_id: { in: [studentId, otherStudentId] } },
    });
    await prisma.student_sections.deleteMany({
      where: { batch_id: { in: [batchId, instructorBatchId] } },
    });
    await prisma.program_section_batches.deleteMany({
      where: { id: { in: [batchId, instructorBatchId] } },
    });
    await prisma.sections.deleteMany({
      where: { id: sectionId },
    });
    await prisma.programs.deleteMany({
      where: { id: programId },
    });
    await prisma.student_report_heads.deleteMany({
      where: { id: reportHeadId },
    });
    await prisma.students.deleteMany({
      where: { id: { in: [studentId, otherStudentId] } },
    });
    await prisma.institution_users.deleteMany({
      where: { id: { in: [tutorUserId, otherTutorUserId, instructorUserId, staffUserId] } },
    });
    if (createdInstructorRole) {
      await prisma.institution_roles.deleteMany({
        where: { id: instructorRoleId },
      });
    }
    if (createdStaffRole) {
      await prisma.institution_roles.deleteMany({
        where: { id: staffRoleId },
      });
    }
  });

  it('GET /api/student-report-heads requires institution_user and returns canonical enum heads plus active heads', async () => {
    const studentAttempt = await request(app)
      .get('/api/student-report-heads')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentAttempt.status).toBe(401);

    const res = await request(app)
      .get('/api/student-report-heads')
      .set('Authorization', `Bearer ${instructorToken}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const names = res.body.data.map((h: { name: string }) => h.name);
    expect(names).toContain('Welcome Call');
    expect(names).toContain('Service Call');
    expect(names).toContain('Module Wise Review');
    expect(res.body.data.some((h: { id: number }) => h.id === Number(reportHeadId))).toBe(true);
  });

  it('POST /api/student-reports validates payload and creates reports via Admin and Instructor using enums or ID', async () => {
    const invalidRes = await request(app)
      .post('/api/student-reports')
      .set('Authorization', `Bearer ${tutorToken}`)
      .send({});
    expect(invalidRes.status).toBe(422);

    const invalidEnumRes = await request(app)
      .post('/api/student-reports')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        student_id: Number(studentId),
        report_head: 'unknown enum head',
        description: 'Invalid enum',
      });
    expect(invalidEnumRes.status).toBe(422);

    const missingHeadRes = await request(app)
      .post('/api/student-reports')
      .set('Authorization', `Bearer ${tutorToken}`)
      .send({
        student_id: Number(studentId),
        report_head_id: 999999,
        description: 'Test',
      });
    expect(missingHeadRes.status).toBe(404);

    const staffDeniedRes = await request(app)
      .post('/api/student-reports')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        student_id: Number(studentId),
        report_head: 'welcome call',
        description: 'Denied staff',
      });
    expect(staffDeniedRes.status).toBe(403);

    const outOfBatchInstructorRes = await request(app)
      .post('/api/student-reports')
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({
        student_id: Number(studentId),
        report_head: 'welcome call',
        description: 'Out of batch',
      });
    expect(outOfBatchInstructorRes.status).toBe(403);

    const createRes = await request(app)
      .post('/api/student-reports')
      .set('Authorization', `Bearer ${tutorToken}`)
      .send({
        student_id: Number(studentId),
        report_head_id: Number(reportHeadId),
        description: 'Missed morning standup twice',
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.success).toBe(true);
    expect(createRes.body.data.report_head).toContain('Discipline Warning');
    expect(createRes.body.data.created_by.role).toBe('Tutor');
    createdReportId = createRes.body.data.id;

    const adminWelcomeRes = await request(app)
      .post('/api/student-reports')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        student_id: Number(studentId),
        report_head: 'welcome call',
        description: 'Admin welcome call completed',
      });
    expect(adminWelcomeRes.status).toBe(201);
    expect(adminWelcomeRes.body.data.report_head).toBe('Welcome Call');
    expect(adminWelcomeRes.body.data.created_by.role).toBe('Admin');

    const instructorServiceRes = await request(app)
      .post('/api/student-reports')
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({
        student_id: Number(otherStudentId),
        report_head: 'service call',
        description: 'Instructor service call logged',
      });
    expect(instructorServiceRes.status).toBe(201);
    expect(instructorServiceRes.body.data.report_head).toBe('Service Call');
    expect(instructorServiceRes.body.data.created_by.role).toBe('Instructor');

    const instructorReviewRes = await request(app)
      .post('/api/student-reports')
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({
        student_id: Number(otherStudentId),
        report_head: 'module wise review',
        description: 'Instructor module wise review logged',
      });
    expect(instructorReviewRes.status).toBe(201);
    expect(instructorReviewRes.body.data.report_head).toBe('Module Wise Review');
  });

  it('GET /api/student-reports/list scopes by staff role and filters properly', async () => {
    const tutorRes = await request(app)
      .get(`/api/student-reports/list?student_id=${Number(studentId)}&report_head_id=${Number(reportHeadId)}`)
      .set('Authorization', `Bearer ${tutorToken}`);
    expect(tutorRes.status).toBe(200);
    expect(tutorRes.body.data.some((r: { id: number }) => r.id === createdReportId)).toBe(true);

    const instructorRes = await request(app)
      .get(`/api/student-reports/list?student_id=${Number(otherStudentId)}&report_head=service call`)
      .set('Authorization', `Bearer ${instructorToken}`);
    expect(instructorRes.status).toBe(200);
    expect(instructorRes.body.data.some((r: { report_head: string }) => r.report_head === 'Service Call')).toBe(true);

    const outOfScopeTutorRes = await request(app)
      .get(`/api/student-reports/list?student_id=${Number(studentId)}`)
      .set('Authorization', `Bearer ${otherTutorToken}`);
    expect(outOfScopeTutorRes.status).toBe(403);

    const adminRoleFilterRes = await request(app)
      .get(`/api/student-reports/list?student_id=${Number(studentId)}&role=Tutor`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminRoleFilterRes.status).toBe(200);
    expect(adminRoleFilterRes.body.data.some((r: { id: number }) => r.id === createdReportId)).toBe(true);
  });

  it('DELETE /api/student-reports/:id enforces Admin role, soft-deletes report, and removes from queries', async () => {
    const studentAttempt = await request(app)
      .delete(`/api/student-reports/${createdReportId}`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentAttempt.status).toBe(401);

    const instructorAttempt = await request(app)
      .delete(`/api/student-reports/${createdReportId}`)
      .set('Authorization', `Bearer ${instructorToken}`);
    expect(instructorAttempt.status).toBe(403);

    const deleteRes = await request(app)
      .delete(`/api/student-reports/${createdReportId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.success).toBe(true);

    const repeatDeleteRes = await request(app)
      .delete(`/api/student-reports/${createdReportId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(repeatDeleteRes.status).toBe(404);

    const listAfterDeleteRes = await request(app)
      .get(`/api/student-reports/list?student_id=${Number(studentId)}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listAfterDeleteRes.status).toBe(200);
    expect(listAfterDeleteRes.body.data.some((r: { id: number }) => r.id === createdReportId)).toBe(false);
  });
});

