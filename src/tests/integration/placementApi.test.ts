import fs from 'fs/promises';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { app } from '../../app';
import { prisma } from '../../config/database';
import { env } from '../../config/env';
import { createPlacementRouter } from '../../modules/placement/presentation/routes/placementRoutes';
import { errorHandler } from '../../shared/middleware/errorHandler';
import { passwordSessionProof } from '../../shared/utils/sessionTokens';

describe('Placement Module API Integration Tests', () => {
  const uniqueSuffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const generatedFiles: string[] = [];

  let adminRoleId: bigint;
  let tutorRoleId: bigint;
  let placementRoleId: bigint;

  let adminUserId: bigint;
  let tutorUserId: bigint;
  let placementUserId: bigint;
  let otherPlacementUserId: bigint;

  let studentId: bigint;
  let programId: bigint;
  let sectionId: bigint;
  let batchId: bigint;
  let studentSectionId: bigint;

  let emailEnabledTypeId: bigint;
  let emailDisabledTypeId: bigint;

  let createdCompanyId: number;
  let createdDetailId: number;
  let createdPlacementId: number;
  let createdFeedbackId: number;

  let adminToken: string;
  let tutorToken: string;
  let placementToken: string;
  let studentToken: string;

  beforeAll(async () => {
    const ensureRole = async (name: string) => {
      const existing = await prisma.institution_roles.findFirst({ where: { name } });
      if (existing) return existing.id;
      const created = await prisma.institution_roles.create({
        data: {
          name,
          status: 'Active',
          created_by: BigInt(1),
          updated_by: BigInt(1),
        },
      });
      return created.id;
    };

    adminRoleId = await ensureRole('Admin');
    tutorRoleId = await ensureRole('Tutor');
    placementRoleId = await ensureRole('Placement Officer');

    const createStaff = async (roleId: bigint, prefix: string) =>
      prisma.institution_users.create({
        data: {
          role_id: roleId,
          first_name: prefix,
          last_name: 'PlacementStaff',
          gender: 'Other',
          email: `${prefix}.${uniqueSuffix}@knovista.com`,
          username: `${prefix}_${uniqueSuffix}`,
          password: 'hashed-password-placeholder',
          status: 'Active',
          created_by: BigInt(1),
          updated_by: BigInt(1),
        },
      });

    const adminUser = await createStaff(adminRoleId, 'pladmin');
    const tutorUser = await createStaff(tutorRoleId, 'pltutor');
    const placementUser = await createStaff(placementRoleId, 'plofficer');
    const otherPlacementUser = await createStaff(placementRoleId, 'plotherofficer');

    adminUserId = adminUser.id;
    tutorUserId = tutorUser.id;
    placementUserId = placementUser.id;
    otherPlacementUserId = otherPlacementUser.id;

    const student = await prisma.students.create({
      data: {
        first_name: 'Placement',
        last_name: 'Candidate',
        gender: 'Female',
        mobile_no: '9222200001',
        email: `placement.candidate.${uniqueSuffix}@knovista.com`,
        username: `plcandidate_${uniqueSuffix}`,
        password: 'hashed-password-placeholder',
        status: 'Active',
        login_status: 'active',
        created_by: BigInt(1),
        updated_by: BigInt(1),
      },
    });
    studentId = student.id;

    const program = await prisma.programs.create({
      data: {
        code: `PLP-${uniqueSuffix.slice(-8)}`,
        name: `Placement Program ${uniqueSuffix}`,
        language: 'English',
        status: 'Active',
        created_by: adminUserId,
        updated_by: adminUserId,
      },
    });
    programId = program.id;

    const section = await prisma.sections.create({
      data: {
        code: `PLS-${uniqueSuffix.slice(-8)}`,
        program_id: programId,
        name: `Placement Section ${uniqueSuffix}`,
        position: 'Software Engineer',
        status: 'Active',
        created_by: adminUserId,
        updated_by: adminUserId,
      },
    });
    sectionId = section.id;

    const batch = await prisma.program_section_batches.create({
      data: {
        section_id: sectionId,
        batch_name: `Placement Batch ${uniqueSuffix}`,
        tutor_id: tutorUserId,
        placement_officer_id: placementUserId,
        status: 'Active',
        created_by: adminUserId,
        updated_by: adminUserId,
      },
    });
    batchId = batch.id;

    const enrollment = await prisma.student_sections.create({
      data: {
        student_id: studentId,
        batch_id: batchId,
        start_date: new Date('2026-01-15'),
        end_date: new Date('2026-07-15'),
        status: 'active',
        created_by: adminUserId,
        updated_by: adminUserId,
      },
    });
    studentSectionId = enrollment.id;

    const enabledType = await prisma.placement_types.create({
      data: {
        name: `Terms Type ${uniqueSuffix}`,
        send_email: true,
        status: 'Active',
      },
    });
    emailEnabledTypeId = enabledType.id;

    const disabledType = await prisma.placement_types.create({
      data: {
        name: `Mock Type ${uniqueSuffix}`,
        send_email: false,
        status: 'Active',
      },
    });
    emailDisabledTypeId = disabledType.id;

    adminToken = jwt.sign(
      {
        sub: Number(adminUserId),
        prv: 'App\\Models\\InstitutionUser',
        pwd: passwordSessionProof('hashed-password-placeholder', env.JWT_SECRET),
      },
      env.JWT_SECRET,
      { expiresIn: '1h', algorithm: 'HS256' }
    );

    tutorToken = jwt.sign(
      {
        sub: Number(tutorUserId),
        prv: 'App\\Models\\InstitutionUser',
        pwd: passwordSessionProof('hashed-password-placeholder', env.JWT_SECRET),
      },
      env.JWT_SECRET,
      { expiresIn: '1h', algorithm: 'HS256' }
    );

    placementToken = jwt.sign(
      {
        sub: Number(placementUserId),
        prv: 'App\\Models\\InstitutionUser',
        pwd: passwordSessionProof('hashed-password-placeholder', env.JWT_SECRET),
      },
      env.JWT_SECRET,
      { expiresIn: '1h', algorithm: 'HS256' }
    );

    studentToken = jwt.sign(
      {
        sub: Number(studentId),
        prv: 'App\\Models\\Student',
        pwd: passwordSessionProof('hashed-password-placeholder', env.JWT_SECRET),
      },
      env.JWT_SECRET,
      { expiresIn: '1h', algorithm: 'HS256' }
    );
  });

  afterAll(async () => {
    for (const filePath of generatedFiles) {
      await fs.rm(filePath, { force: true });
    }
    await prisma.student_notifications.deleteMany({
      where: { student_id: studentId },
    });
    await prisma.admin_notifications.deleteMany({
      where: { user_id: { in: [adminUserId, placementUserId, otherPlacementUserId] } },
    });
    await prisma.student_section_placement_feedbacks.deleteMany({
      where: { student_id: studentId },
    });
    await prisma.student_section_placements.deleteMany({
      where: { student_section_id: studentSectionId },
    });
    await prisma.placement_types.deleteMany({
      where: { id: { in: [emailEnabledTypeId, emailDisabledTypeId] } },
    });
    if (createdCompanyId) {
      await prisma.placement_details.deleteMany({
        where: { placement_company_id: BigInt(createdCompanyId) },
      });
      await prisma.placement_company.deleteMany({
        where: { id: BigInt(createdCompanyId) },
      });
    }
    await prisma.student_sections.deleteMany({ where: { id: studentSectionId } });
    await prisma.program_section_batches.deleteMany({ where: { id: batchId } });
    await prisma.sections.deleteMany({ where: { id: sectionId } });
    await prisma.programs.deleteMany({ where: { id: programId } });
    await prisma.students.deleteMany({ where: { id: studentId } });
    await prisma.institution_users.deleteMany({
      where: {
        id: {
          in: [adminUserId, tutorUserId, placementUserId, otherPlacementUserId],
        },
      },
    });
  });

  it('rejects unauthenticated and student requests to placement endpoints', async () => {
    const noAuth = await request(app).get('/api/placement-companies');
    expect(noAuth.status).toBe(401);

    const studentRes = await request(app)
      .get('/api/placement-companies')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentRes.status).toBe(401);
  });

  it('enforces RBAC on placement company creation and approval', async () => {
    const tutorCreate = await request(app)
      .post('/api/placement-companies')
      .set('Authorization', `Bearer ${tutorToken}`)
      .send({ name: 'Unauthorized Co' });
    expect(tutorCreate.status).toBe(403);
  });

  it('handles full placement company, approval, student assignment, and 3-round interview lifecycle', async () => {
    const createRes = await request(app)
      .post('/api/placement-companies')
      .set('Authorization', `Bearer ${placementToken}`)
      .send({
        name: `TechPartner ${uniqueSuffix}`,
        no_of_vaccancies: 4,
        date: '2026-12-20',
        contact_person: 'HR Manager',
        contact_number: '9876543210',
        intership_program: Number(sectionId),
        email: 'hr@techpartner.test',
        location: 'Kochi',
        salary_package: '30000',
        job_description: 'Full stack developer',
        status: 'active',
        created_by: 999999,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.success).toBe(true);
    expect(createRes.body.data.created_by).toBe(Number(placementUserId));
    expect(createRes.body.data.auth_status).toBe('pending');
    createdCompanyId = createRes.body.data.id;

    const listRes = await request(app)
      .get(`/api/placement-companies?section_id=${Number(sectionId)}&name=TechPartner`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].section.trainer.id).toBe(Number(tutorUserId));

    const updateRes = await request(app)
      .post('/api/placement-companies/update')
      .set('Authorization', `Bearer ${placementToken}`)
      .send({
        record_id: createdCompanyId,
        location: 'Bengaluru',
        no_of_vaccancies: 6,
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.location).toBe('Bengaluru');
    expect(updateRes.body.data.no_of_vaccancies).toBe(6);

    const approveRes = await request(app)
      .post('/api/placement-companies/approve-auth-status')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        record_id: createdCompanyId,
        auth_status: 'approved',
        auth_at: '2026-12-17 12:00:00',
      });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.auth_status).toBe('approved');
    expect(approveRes.body.data.auth_by).toBe(Number(adminUserId));

    const reApproveRes = await request(app)
      .post('/api/placement-companies/approve-auth-status')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        record_id: createdCompanyId,
        auth_status: 'rejected',
      });
    expect(reApproveRes.status).toBe(409);

    const assignRes = await request(app)
      .post('/api/placement-companies/assign-student')
      .set('Authorization', `Bearer ${placementToken}`)
      .send({
        record_id: createdCompanyId,
        student_id: Number(studentId),
        remark: 'Strong portfolio',
      });
    expect(assignRes.status).toBe(201);
    expect(assignRes.body.data.student_id).toBe(Number(studentId));
    createdDetailId = assignRes.body.data.id;

    const duplicateAssignRes = await request(app)
      .post('/api/placement-companies/assign-student')
      .set('Authorization', `Bearer ${placementToken}`)
      .send({
        record_id: createdCompanyId,
        student_id: Number(studentId),
      });
    expect(duplicateAssignRes.status).toBe(409);

    const invalidScheduleRes = await request(app)
      .post('/api/placement-details/change-status')
      .set('Authorization', `Bearer ${placementToken}`)
      .send({
        record_id: createdDetailId,
        status: 'scheduled',
        order: 'first',
      });
    expect(invalidScheduleRes.status).toBe(422);

    const round1ScheduleRes = await request(app)
      .post('/api/placement-details/change-status')
      .set('Authorization', `Bearer ${placementToken}`)
      .send({
        record_id: createdDetailId,
        status: 'scheduled',
        order: 'first',
        interview_date: '2026-12-22 00:00:00',
        remarks: 'Round 1 scheduled',
      });
    expect(round1ScheduleRes.status).toBe(200);
    expect(round1ScheduleRes.body.data.status).toBe('scheduled');
    expect(round1ScheduleRes.body.data.interview_date).toBe('2026-12-22');

    const round2ScheduleRes = await request(app)
      .post('/api/placement-details/change-status')
      .set('Authorization', `Bearer ${placementToken}`)
      .send({
        record_id: createdDetailId,
        status: 'scheduled',
        order: 'second',
        interview_date: '2026-12-24 00:00:00',
      });
    expect(round2ScheduleRes.status).toBe(200);
    expect(round2ScheduleRes.body.data.second_status).toBe('scheduled');

    const round3HoldRes = await request(app)
      .post('/api/placement-details/change-status')
      .set('Authorization', `Bearer ${placementToken}`)
      .send({
        record_id: createdDetailId,
        status: 'hold',
        order: 'third',
      });
    expect(round3HoldRes.status).toBe(200);
    expect(round3HoldRes.body.data.third_status).toBe('hold');

    const fetchDetailsRes = await request(app)
      .post('/api/placement-details/fetch')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ placement_company_id: createdCompanyId });
    expect(fetchDetailsRes.status).toBe(200);
    expect(fetchDetailsRes.body.data).toHaveLength(1);
    expect(fetchDetailsRes.body.data[0].student.id).toBe(Number(studentId));

    const deleteRes = await request(app)
      .post('/api/placement-companies/soft-delete')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ record_id: createdCompanyId });
    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.data.status).toBe('deleted');

    const listAfterDeleteRes = await request(app)
      .get(`/api/placement-companies?section_id=${Number(sectionId)}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listAfterDeleteRes.status).toBe(200);
    expect(listAfterDeleteRes.body.data).toHaveLength(0);
  });

  it('handles placement types, student section feedbacks, terms email, and officer student roster', async () => {
    const typesRes = await request(app)
      .get('/api/placement-types?status=Active')
      .set('Authorization', `Bearer ${placementToken}`);
    expect(typesRes.status).toBe(200);
    expect(Array.isArray(typesRes.body.data)).toBe(true);

    const saveFeedbackRes = await request(app)
      .post('/api/placements/feedback')
      .set('Authorization', `Bearer ${placementToken}`)
      .send({
        student_id: Number(studentId),
        student_section_id: Number(studentSectionId),
        placement_type_id: Number(emailEnabledTypeId),
        feedback: 'Cleared mock round cleanly',
      });
    expect(saveFeedbackRes.status).toBe(201);
    createdPlacementId = saveFeedbackRes.body.data.placement_id;
    createdFeedbackId = saveFeedbackRes.body.data.feedback_id;

    const listByQueryRes = await request(app)
      .get(`/api/placements/feedbacks?student_section_id=${Number(studentSectionId)}`)
      .set('Authorization', `Bearer ${placementToken}`);
    expect(listByQueryRes.status).toBe(200);
    expect(listByQueryRes.body.data.from_date).toBe('2026-01-15');
    expect(listByQueryRes.body.data.to_date).toBe('2026-03-15');

    const listByParamRes = await request(app)
      .get(`/api/placements/feedbacks/${Number(studentSectionId)}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listByParamRes.status).toBe(200);

    const mockPdfGenerator = {
      generate: vi.fn().mockResolvedValue(Buffer.from('%PDF-1.4 mock terms')),
    };
    const mockMailer = {
      sendTermsEmail: vi.fn().mockResolvedValue(undefined),
    };

    const isolatedApp = express();
    isolatedApp.use(express.json());
    isolatedApp.use(
      '/api',
      createPlacementRouter({
        pdfGenerator: mockPdfGenerator,
        mailer: mockMailer,
      })
    );
    isolatedApp.use(errorHandler);

    const sendEmailRes = await request(isolatedApp)
      .post('/api/placements/send-email')
      .set('Authorization', `Bearer ${placementToken}`)
      .send({ placement_id: createdPlacementId });

    expect(sendEmailRes.status).toBe(200);
    expect(sendEmailRes.body.data.placement_id).toBe(createdPlacementId);
    expect(mockPdfGenerator.generate).toHaveBeenCalledTimes(1);
    expect(mockMailer.sendTermsEmail).toHaveBeenCalledTimes(1);

    const sendEmailArgs = mockMailer.sendTermsEmail.mock.calls[0]?.[0];
    if (sendEmailArgs?.attachmentPath) {
      generatedFiles.push(sendEmailArgs.attachmentPath);
    }

    const disabledSaveRes = await request(app)
      .post('/api/placements/feedback')
      .set('Authorization', `Bearer ${placementToken}`)
      .send({
        student_id: Number(studentId),
        student_section_id: Number(studentSectionId),
        placement_type_id: Number(emailDisabledTypeId),
        feedback: 'Mock feedback',
      });
    const disabledPlacementId = disabledSaveRes.body.data.placement_id;

    const disabledEmailRes = await request(isolatedApp)
      .post('/api/placements/send-email')
      .set('Authorization', `Bearer ${placementToken}`)
      .send({ placement_id: disabledPlacementId });
    expect(disabledEmailRes.status).toBe(422);

    const deleteFeedbackRes = await request(app)
      .delete(`/api/placements/feedbacks/${createdFeedbackId}`)
      .set('Authorization', `Bearer ${placementToken}`);
    expect(deleteFeedbackRes.status).toBe(200);

    const deleteMissingRes = await request(app)
      .delete(`/api/placements/feedbacks/${createdFeedbackId}`)
      .set('Authorization', `Bearer ${placementToken}`);
    expect(deleteMissingRes.status).toBe(404);

    const officerRosterRes = await request(app)
      .get(`/api/placement-officer/students?placement_officer_id=${Number(placementUserId)}`)
      .set('Authorization', `Bearer ${placementToken}`);
    expect(officerRosterRes.status).toBe(200);
    expect(officerRosterRes.body.data).toHaveLength(1);
    expect(officerRosterRes.body.data[0]).toMatchObject({
      student_id: Number(studentId),
      student_section_id: Number(studentSectionId),
      batch_id: Number(batchId),
      section_id: Number(sectionId),
    });

    const otherOfficerForbiddenRes = await request(app)
      .get(`/api/placement-officer/students?placement_officer_id=${Number(otherPlacementUserId)}`)
      .set('Authorization', `Bearer ${placementToken}`);
    expect(otherOfficerForbiddenRes.status).toBe(403);
  });
});
