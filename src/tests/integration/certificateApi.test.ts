import fs from 'fs/promises';
import path from 'path';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { app } from '../../app';
import { prisma } from '../../config/database';
import { env } from '../../config/env';
import { createCertificateRouter } from '../../modules/certificate/presentation/routes/certificateRoutes';
import { errorHandler } from '../../shared/middleware/errorHandler';
import { passwordSessionProof } from '../../shared/utils/sessionTokens';

describe('Certificate Module API Integration Tests', () => {
  const uniqueSuffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const generatedFiles: string[] = [];

  let adminRoleId: bigint;
  let tutorRoleId: bigint;
  let placementRoleId: bigint;

  let adminUserId: bigint;
  let tutorUserId: bigint;
  let otherTutorUserId: bigint;
  let placementUserId: bigint;

  let studentId: bigint;
  let otherStudentId: bigint;
  let programId: bigint;
  let sectionId: bigint;
  let tutorBatchId: bigint;
  let otherBatchId: bigint;
  let tutorStudentSectionId: bigint;
  let otherStudentSectionId: bigint;
  let certificateTypeId: bigint;

  let createdCertificateId: number;
  let secondCertificateId: number;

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
          last_name: 'Staff',
          gender: 'Other',
          email: `${prefix}.${uniqueSuffix}@knovista.com`,
          username: `${prefix}_${uniqueSuffix}`,
          password: 'hashed-password-placeholder',
          status: 'Active',
          created_by: BigInt(1),
          updated_by: BigInt(1),
        },
      });

    const adminUser = await createStaff(adminRoleId, 'certadmin');
    const tutorUser = await createStaff(tutorRoleId, 'certtutor');
    const otherTutor = await createStaff(tutorRoleId, 'certothertutor');
    const placementUser = await createStaff(placementRoleId, 'certplacement');

    adminUserId = adminUser.id;
    tutorUserId = tutorUser.id;
    otherTutorUserId = otherTutor.id;
    placementUserId = placementUser.id;

    const student = await prisma.students.create({
      data: {
        first_name: 'CertPrimary',
        last_name: 'Learner',
        gender: 'Female',
        mobile_no: '9111100001',
        email: `cert.primary.${uniqueSuffix}@knovista.com`,
        username: `certprimary_${uniqueSuffix}`,
        password: 'hashed-password-placeholder',
        status: 'Active',
        login_status: 'active',
        created_by: BigInt(1),
        updated_by: BigInt(1),
      },
    });
    studentId = student.id;

    const otherStudent = await prisma.students.create({
      data: {
        first_name: 'CertSecondary',
        last_name: 'Learner',
        gender: 'Male',
        mobile_no: '9111100002',
        email: `cert.secondary.${uniqueSuffix}@knovista.com`,
        username: `certsecondary_${uniqueSuffix}`,
        password: 'hashed-password-placeholder',
        status: 'Active',
        login_status: 'inactive',
        created_by: BigInt(1),
        updated_by: BigInt(1),
      },
    });
    otherStudentId = otherStudent.id;

    const program = await prisma.programs.create({
      data: {
        code: `CP-${uniqueSuffix.slice(-8)}`,
        name: `Cert Program ${uniqueSuffix}`,
        language: 'English',
        status: 'Active',
        created_by: adminUserId,
        updated_by: adminUserId,
      },
    });
    programId = program.id;

    const section = await prisma.sections.create({
      data: {
        code: `CS-${uniqueSuffix.slice(-8)}`,
        program_id: programId,
        name: `Cert Section ${uniqueSuffix}`,
        position: 'Software Engineer',
        status: 'Active',
        created_by: adminUserId,
        updated_by: adminUserId,
      },
    });
    sectionId = section.id;

    const tutorBatch = await prisma.program_section_batches.create({
      data: {
        section_id: sectionId,
        batch_name: `Cert Alpha Batch ${uniqueSuffix}`,
        tutor_id: tutorUserId,
        placement_officer_id: placementUserId,
        status: 'Active',
        created_by: adminUserId,
        updated_by: adminUserId,
      },
    });
    tutorBatchId = tutorBatch.id;

    const otherBatch = await prisma.program_section_batches.create({
      data: {
        section_id: sectionId,
        batch_name: `Cert Beta Batch ${uniqueSuffix}`,
        tutor_id: otherTutorUserId,
        placement_officer_id: null,
        status: 'Active',
        created_by: adminUserId,
        updated_by: adminUserId,
      },
    });
    otherBatchId = otherBatch.id;

    const enrollment1 = await prisma.student_sections.create({
      data: {
        student_id: studentId,
        batch_id: tutorBatchId,
        start_date: new Date('2026-01-01'),
        end_date: new Date('2026-06-01'),
        status: 'active',
        created_by: adminUserId,
        updated_by: adminUserId,
      },
    });
    tutorStudentSectionId = enrollment1.id;

    const enrollment2 = await prisma.student_sections.create({
      data: {
        student_id: otherStudentId,
        batch_id: otherBatchId,
        start_date: new Date('2026-02-01'),
        end_date: new Date('2026-07-01'),
        status: 'active',
        created_by: adminUserId,
        updated_by: adminUserId,
      },
    });
    otherStudentSectionId = enrollment2.id;

    const existingType = await prisma.certificate_types.findFirst({
      where: { status: { not: 'deleted' } },
      orderBy: { id: 'asc' },
    });
    if (existingType) {
      certificateTypeId = existingType.id;
    } else {
      const createdType = await prisma.certificate_types.create({
        data: { name: 'Internship Certificate', status: 'active' },
      });
      certificateTypeId = createdType.id;
    }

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
    for (const relPath of generatedFiles) {
      await fs.rm(path.join(process.cwd(), 'uploads', relPath), { force: true });
    }
    await prisma.student_section_certificates.deleteMany({
      where: {
        student_section_id: {
          in: [tutorStudentSectionId, otherStudentSectionId],
        },
      },
    });
    await prisma.student_sections.deleteMany({
      where: { id: { in: [tutorStudentSectionId, otherStudentSectionId] } },
    });
    await prisma.program_section_batches.deleteMany({
      where: { id: { in: [tutorBatchId, otherBatchId] } },
    });
    await prisma.sections.deleteMany({ where: { id: sectionId } });
    await prisma.programs.deleteMany({ where: { id: programId } });
    await prisma.students.deleteMany({
      where: { id: { in: [studentId, otherStudentId] } },
    });
    await prisma.institution_users.deleteMany({
      where: {
        id: {
          in: [adminUserId, tutorUserId, otherTutorUserId, placementUserId],
        },
      },
    });
  });

  it('rejects unauthenticated and student access to staff certificate endpoints', async () => {
    const noAuthRes = await request(app).get(
      '/api/student-section-certificates?page=1&per_page=10'
    );
    expect(noAuthRes.status).toBe(401);

    const studentRes = await request(app)
      .get('/api/student-section-certificates?page=1&per_page=10')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentRes.status).toBe(401);
  });

  it('returns active certificate types via GET /api/certificate-types', async () => {
    const res = await request(app)
      .get('/api/certificate-types')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  it('rejects certificate creation by Tutor with 403 and allows Admin and Placement Officer', async () => {
    const tutorRes = await request(app)
      .post('/api/student-section-certificates')
      .set('Authorization', `Bearer ${tutorToken}`)
      .send({
        student_section_id: Number(tutorStudentSectionId),
        certificate_type_id: Number(certificateTypeId),
      });
    expect(tutorRes.status).toBe(403);

    const createFirstRes = await request(app)
      .post('/api/student-section-certificates')
      .set('Authorization', `Bearer ${placementToken}`)
      .send({
        student_section_id: Number(tutorStudentSectionId),
        certificate_type_id: Number(certificateTypeId),
        start_date: '2026-01-01',
        end_date: '2026-06-01',
        is_placement_needed: 1,
      });

    expect(createFirstRes.status).toBe(201);
    expect(createFirstRes.body.success).toBe(true);
    expect(createFirstRes.body.data.status).toBe('pending');
    expect(createFirstRes.body.data.certificate_number).toMatch(
      /^KNV\/IN\/\d{4}\/\d{4,}$/
    );
    createdCertificateId = createFirstRes.body.data.id;

    const createSecondRes = await request(app)
      .post('/api/student-section-certificates')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        student_section_id: Number(otherStudentSectionId),
        certificate_type_id: Number(certificateTypeId),
        start_date: '2026-02-01',
        end_date: '2026-07-01',
        is_placement_needed: 0,
      });
    expect(createSecondRes.status).toBe(201);
    secondCertificateId = createSecondRes.body.data.id;
  });

  it('validates query parameters on GET /api/student-section-certificates', async () => {
    const invalidRes = await request(app)
      .get('/api/student-section-certificates?page=0&per_page=500')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(invalidRes.status).toBe(422);
  });

  it('lists certificates with pagination, filters, and role scoping', async () => {
    const adminListRes = await request(app)
      .get(
        `/api/student-section-certificates?page=1&per_page=10&keyword=CertPrimary&login_status=true`
      )
      .set('Authorization', `Bearer ${adminToken}`);

    expect(adminListRes.status).toBe(200);
    expect(adminListRes.body.success).toBe(true);
    expect(adminListRes.body.pagination).toMatchObject({
      current_page: 1,
      per_page: 10,
      total: 1,
      last_page: 1,
      from: 1,
      to: 1,
    });
    expect(adminListRes.body.data).toHaveLength(1);
    expect(adminListRes.body.data[0]).toMatchObject({
      id: createdCertificateId,
      student_section_id: Number(tutorStudentSectionId),
      is_placement_needed: true,
      certificate_file_path: null,
      status: 'pending',
      student: {
        id: Number(studentId),
        first_name: 'CertPrimary',
        last_name: 'Learner',
        login_status: true,
      },
      batch: {
        id: Number(tutorBatchId),
      },
      section: {
        id: Number(sectionId),
      },
      program: {
        id: Number(programId),
      },
    });

    const tutorListRes = await request(app)
      .get('/api/student-section-certificates?page=1&per_page=10')
      .set('Authorization', `Bearer ${tutorToken}`);

    expect(tutorListRes.status).toBe(200);
    const tutorIds = (tutorListRes.body.data as Array<{ id: number }>).map(
      (item) => item.id
    );
    expect(tutorIds).toContain(createdCertificateId);
    expect(tutorIds).not.toContain(secondCertificateId);
  });

  it('generates PDF via headless Chrome and serves it publicly at GET /api/certificate-files/:id', async () => {
    const genRes = await request(app)
      .post(`/api/student-section-certificates/${createdCertificateId}/generate`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(genRes.status).toBe(200);
    expect(genRes.body.success).toBe(true);
    expect(genRes.body.data.certificate_id).toBe(createdCertificateId);
    expect(genRes.body.data.file_path).toMatch(/^certificates\/certificate_/);
    expect(genRes.body.data.file_url).toContain(
      `/api/certificate-files/${createdCertificateId}`
    );

    generatedFiles.push(genRes.body.data.file_path);

    const listAfterGen = await request(app)
      .get(
        `/api/student-section-certificates?student_section_id=${Number(
          tutorStudentSectionId
        )}&page=1&per_page=10`
      )
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listAfterGen.status).toBe(200);
    expect(listAfterGen.body.data[0].status).toBe('generated');
    expect(listAfterGen.body.data[0].certificate_file_path).toContain(
      `/api/certificate-files/${createdCertificateId}`
    );

    const fileRes = await request(app).get(
      `/api/certificate-files/${createdCertificateId}`
    );
    expect(fileRes.status).toBe(200);
    expect(fileRes.headers['content-type']).toContain('application/pdf');
    expect(fileRes.headers['content-disposition']).toContain('inline;');
  }, 30000);

  it('sends certificate email and marks status sent', async () => {
    const mockMailer = { send: vi.fn().mockResolvedValue(undefined) };
    const mockWhatsapp = { notifyIssued: vi.fn().mockResolvedValue(undefined) };

    const isolatedApp = express();
    isolatedApp.use(express.json());
    isolatedApp.use(
      '/api',
      createCertificateRouter({
        mailer: mockMailer,
        whatsappNotifier: mockWhatsapp,
      })
    );
    isolatedApp.use(errorHandler);

    const sendRes = await request(isolatedApp)
      .post('/api/student-section-certificates/send-email')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        certificate_id: createdCertificateId,
        message: 'Congratulations on finishing!',
      });

    expect(sendRes.status).toBe(200);
    expect(sendRes.body.success).toBe(true);
    expect(mockMailer.send).toHaveBeenCalledTimes(1);
    expect(mockWhatsapp.notifyIssued).toHaveBeenCalledTimes(1);

    const updated = await prisma.student_section_certificates.findUnique({
      where: { id: BigInt(createdCertificateId) },
    });
    expect(updated?.status).toBe('sent');
    expect(updated?.email_sent_at).not.toBeNull();
  });
});

