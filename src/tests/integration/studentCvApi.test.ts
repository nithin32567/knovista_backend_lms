import fs from 'fs';
import jwt from 'jsonwebtoken';
import path from 'path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../../app';
import { prisma } from '../../config/database';
import { env } from '../../config/env';
import { passwordSessionProof } from '../../shared/utils/sessionTokens';

describe('Student CV API Integration Tests', () => {
  const uniqueSuffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const createdFiles: string[] = [];

  let adminRoleId: bigint;
  let tutorRoleId: bigint;
  let salesRoleId: bigint;
  let placementRoleId: bigint;

  let adminUserId: bigint;
  let tutorUserId: bigint;
  let salesUserId: bigint;
  let placementUserId: bigint;

  let student1Id: bigint;
  let student2Id: bigint;
  let programId: bigint;
  let sectionId: bigint;
  let batch1Id: bigint;
  let batch2Id: bigint;
  let enrollment1Id: bigint;
  let enrollment2Id: bigint;
  let certTypeId: bigint;
  let certId: bigint;

  let adminToken: string;
  let tutorToken: string;
  let salesToken: string;
  let placementToken: string;
  let studentToken: string;

  const signToken = (sub: bigint, provider: string): string =>
    jwt.sign(
      {
        sub: Number(sub),
        prv: provider,
        pwd: passwordSessionProof('hashed-password-placeholder', env.JWT_SECRET),
      },
      env.JWT_SECRET,
      { expiresIn: '1h', algorithm: 'HS256' }
    );

  beforeAll(async () => {
    const ensureRole = async (name: string): Promise<bigint> => {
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
    salesRoleId = await ensureRole('Sales Analyst');
    placementRoleId = await ensureRole('Placement Officer');

    const createStaff = async (roleId: bigint, prefix: string) =>
      prisma.institution_users.create({
        data: {
          role_id: roleId,
          first_name: prefix,
          last_name: 'CvStaff',
          gender: 'Other',
          email: `${prefix}.${uniqueSuffix}@knovista.com`,
          username: `${prefix}_${uniqueSuffix}`,
          password: 'hashed-password-placeholder',
          status: 'Active',
          created_by: BigInt(1),
          updated_by: BigInt(1),
        },
      });

    const adminUser = await createStaff(adminRoleId, 'cvadmin');
    const tutorUser = await createStaff(tutorRoleId, 'cvtutor');
    const salesUser = await createStaff(salesRoleId, 'cvsales');
    const placementUser = await createStaff(placementRoleId, 'cvplacement');

    adminUserId = adminUser.id;
    tutorUserId = tutorUser.id;
    salesUserId = salesUser.id;
    placementUserId = placementUser.id;

    const student1 = await prisma.students.create({
      data: {
        first_name: `AlphaCv${uniqueSuffix}`,
        last_name: 'LearnerOne',
        gender: 'Female',
        mobile_no: '9444400001',
        email: `alpha.cv.${uniqueSuffix}@knovista.com`,
        username: `alphacv_${uniqueSuffix}`,
        password: 'hashed-password-placeholder',
        status: 'Active',
        created_by: adminUserId,
        updated_by: adminUserId,
      },
    });
    student1Id = student1.id;

    const student2 = await prisma.students.create({
      data: {
        first_name: `BetaCv${uniqueSuffix}`,
        last_name: 'LearnerTwo',
        gender: 'Male',
        mobile_no: '9444400002',
        email: `beta.cv.${uniqueSuffix}@knovista.com`,
        username: `betacv_${uniqueSuffix}`,
        password: 'hashed-password-placeholder',
        status: 'Active',
        created_by: adminUserId,
        updated_by: adminUserId,
      },
    });
    student2Id = student2.id;

    const program = await prisma.programs.create({
      data: {
        code: `CVP-${uniqueSuffix.slice(-8)}`,
        name: `CV Program ${uniqueSuffix}`,
        language: 'English',
        status: 'Active',
        created_by: adminUserId,
        updated_by: adminUserId,
      },
    });
    programId = program.id;

    const section = await prisma.sections.create({
      data: {
        code: `CVS-${uniqueSuffix.slice(-8)}`,
        program_id: programId,
        name: `CV Section ${uniqueSuffix}`,
        amount: 5999,
        status: 'Active',
        created_by: adminUserId,
        updated_by: adminUserId,
      },
    });
    sectionId = section.id;

    const batch1 = await prisma.program_section_batches.create({
      data: {
        section_id: sectionId,
        batch_name: `CV Batch 1 ${uniqueSuffix}`,
        tutor_id: tutorUserId,
        placement_officer_id: placementUserId,
        status: 'Active',
        created_by: adminUserId,
        updated_by: adminUserId,
      },
    });
    batch1Id = batch1.id;

    const batch2 = await prisma.program_section_batches.create({
      data: {
        section_id: sectionId,
        batch_name: `CV Batch 2 ${uniqueSuffix}`,
        tutor_id: adminUserId,
        status: 'Active',
        created_by: adminUserId,
        updated_by: adminUserId,
      },
    });
    batch2Id = batch2.id;

    const enrollment1 = await prisma.student_sections.create({
      data: {
        student_id: student1Id,
        batch_id: batch1Id,
        status: 'Active',
        created_by: adminUserId,
        updated_by: adminUserId,
      },
    });
    enrollment1Id = enrollment1.id;

    const enrollment2 = await prisma.student_sections.create({
      data: {
        student_id: student2Id,
        batch_id: batch2Id,
        status: 'Active',
        created_by: adminUserId,
        updated_by: adminUserId,
      },
    });
    enrollment2Id = enrollment2.id;

    const certType = await prisma.certificate_types.create({
      data: {
        name: `CV Cert Type ${uniqueSuffix}`,
        status: 'active',
      },
    });
    certTypeId = certType.id;

    const cert = await prisma.student_section_certificates.create({
      data: {
        student_section_id: enrollment1Id,
        certificate_type_id: certTypeId,
        status: 'generated',
        created_by: adminUserId,
        updated_by: adminUserId,
      },
    });
    certId = cert.id;

    adminToken = signToken(adminUserId, 'App\\Models\\InstitutionUser');
    tutorToken = signToken(tutorUserId, 'App\\Models\\InstitutionUser');
    salesToken = signToken(salesUserId, 'App\\Models\\InstitutionUser');
    placementToken = signToken(placementUserId, 'App\\Models\\InstitutionUser');
    studentToken = signToken(student1Id, 'App\\Models\\Student');
  });

  afterAll(async () => {
    for (const filePath of createdFiles) {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    await prisma.student_section_certificates.deleteMany({ where: { id: certId } });
    await prisma.certificate_types.deleteMany({ where: { id: certTypeId } });
    await prisma.student_sections.deleteMany({
      where: { id: { in: [enrollment1Id, enrollment2Id] } },
    });
    await prisma.program_section_batches.deleteMany({
      where: { id: { in: [batch1Id, batch2Id] } },
    });
    await prisma.sections.deleteMany({ where: { id: sectionId } });
    await prisma.programs.deleteMany({ where: { id: programId } });
    await prisma.students.deleteMany({
      where: { id: { in: [student1Id, student2Id] } },
    });
    await prisma.institution_users.deleteMany({
      where: { id: { in: [adminUserId, tutorUserId, salesUserId, placementUserId] } },
    });
  });

  it('rejects unauthenticated, student, and unauthorized role requests', async () => {
    const noAuth = await request(app).get('/api/student-cv/details');
    expect(noAuth.status).toBe(401);

    const studentRes = await request(app)
      .get('/api/student-cv/details')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentRes.status).toBe(401);

    const salesRes = await request(app)
      .get('/api/student-cv/details')
      .set('Authorization', `Bearer ${salesToken}`);
    expect(salesRes.status).toBe(403);
  });

  it('returns filtered student CV details for Admin and respects batch scoping for Tutor and Placement Officer', async () => {
    const adminRes = await request(app)
      .get(`/api/student-cv/details?section_id=${Number(sectionId)}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(adminRes.status).toBe(200);
    expect(adminRes.body.success).toBe(true);
    expect(adminRes.body.data).toHaveLength(2);
    const alphaRow = adminRes.body.data.find(
      (row: { student: { id: number } }) => row.student.id === Number(student1Id)
    );
    expect(alphaRow).toMatchObject({
      student: {
        id: Number(student1Id),
        first_name: `AlphaCv${uniqueSuffix}`,
        last_name: 'LearnerOne',
        email: `alpha.cv.${uniqueSuffix}@knovista.com`,
      },
      sections: [
        {
          batch: `CV Batch 1 ${uniqueSuffix}`,
          section: `CV Section ${uniqueSuffix}`,
          certificate_status: 'generated',
        },
      ],
      cv_full_path: null,
    });

    const fullNameRes = await request(app)
      .get(`/api/student-cv/details?student_name=${encodeURIComponent(`AlphaCv${uniqueSuffix} LearnerOne`)}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(fullNameRes.status).toBe(200);
    expect(fullNameRes.body.data).toHaveLength(1);
    expect(fullNameRes.body.data[0].student.id).toBe(Number(student1Id));

    const certFilterRes = await request(app)
      .get(`/api/student-cv/details?section_id=${Number(sectionId)}&certificate_status=sent`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(certFilterRes.status).toBe(200);
    expect(certFilterRes.body.data[0].sections[0].certificate_status).toBeNull();

    const tutorRes = await request(app)
      .get(`/api/student-cv/details?section_id=${Number(sectionId)}`)
      .set('Authorization', `Bearer ${tutorToken}`);
    expect(tutorRes.status).toBe(200);
    expect(tutorRes.body.data).toHaveLength(1);
    expect(tutorRes.body.data[0].student.id).toBe(Number(student1Id));

    const placementRes = await request(app)
      .get(`/api/student-cv/details?section_id=${Number(sectionId)}`)
      .set('Authorization', `Bearer ${placementToken}`);
    expect(placementRes.status).toBe(200);
    expect(placementRes.body.data).toHaveLength(1);
    expect(placementRes.body.data[0].student.id).toBe(Number(student1Id));
  });

  it('supports CV upload, metadata lookup, has_cv filter, static file serving, RBAC, and delete', async () => {
    const samplePdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF');

    const tutorUpload = await request(app)
      .post(`/api/student-cv/${Number(student1Id)}/cv`)
      .set('Authorization', `Bearer ${tutorToken}`)
      .attach('file', samplePdf, { filename: 'cv.pdf', contentType: 'application/pdf' });
    expect(tutorUpload.status).toBe(403);

    const badType = await request(app)
      .post(`/api/student-cv/${Number(student1Id)}/cv`)
      .set('Authorization', `Bearer ${placementToken}`)
      .attach('file', Buffer.from('plain text'), { filename: 'notes.exe', contentType: 'application/octet-stream' });
    expect(badType.status).toBe(422);

    const outOfScopeUpload = await request(app)
      .post(`/api/student-cv/${Number(student2Id)}/cv`)
      .set('Authorization', `Bearer ${placementToken}`)
      .attach('file', samplePdf, { filename: 'cv.pdf', contentType: 'application/pdf' });
    expect(outOfScopeUpload.status).toBe(403);

    const uploadRes = await request(app)
      .post(`/api/student-cv/${Number(student1Id)}/cv`)
      .set('Authorization', `Bearer ${placementToken}`)
      .attach('file', samplePdf, { filename: 'resume.pdf', contentType: 'application/pdf' });
    expect(uploadRes.status).toBe(200);
    expect(uploadRes.body.success).toBe(true);
    expect(uploadRes.body.data.cv_file_path).toMatch(/^student_cvs\/cv_\d+_\d+\.pdf$/);

    const uploadedDiskPath = path.join(process.cwd(), 'uploads', uploadRes.body.data.cv_file_path as string);
    createdFiles.push(uploadedDiskPath);
    expect(fs.existsSync(uploadedDiskPath)).toBe(true);

    const hasCvTrue = await request(app)
      .get(`/api/student-cv/details?section_id=${Number(sectionId)}&has_cv=true`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(hasCvTrue.status).toBe(200);
    expect(hasCvTrue.body.data).toHaveLength(1);
    expect(hasCvTrue.body.data[0].student.id).toBe(Number(student1Id));
    expect(hasCvTrue.body.data[0].cv_full_path).toContain(uploadRes.body.data.cv_file_path);

    const hasCvFalse = await request(app)
      .get(`/api/student-cv/details?section_id=${Number(sectionId)}&has_cv=false`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(hasCvFalse.status).toBe(200);
    expect(hasCvFalse.body.data).toHaveLength(1);
    expect(hasCvFalse.body.data[0].student.id).toBe(Number(student2Id));

    const downloadMeta = await request(app)
      .get(`/api/student-cv/${Number(student1Id)}/cv`)
      .set('Authorization', `Bearer ${tutorToken}`);
    expect(downloadMeta.status).toBe(200);
    expect(downloadMeta.body.cv_file_path).toBe(uploadRes.body.data.cv_file_path);

    const staticRes = await request(app).get(`/storage/${uploadRes.body.data.cv_file_path}`);
    expect(staticRes.status).toBe(200);

    const deleteRes = await request(app)
      .delete(`/api/student-cv/${Number(student1Id)}/cv`)
      .set('Authorization', `Bearer ${placementToken}`);
    expect(deleteRes.status).toBe(200);
    expect(fs.existsSync(uploadedDiskPath)).toBe(false);

    const afterDelete = await request(app)
      .get(`/api/student-cv/${Number(student1Id)}/cv`)
      .set('Authorization', `Bearer ${placementToken}`);
    expect(afterDelete.status).toBe(404);
  });

  it('validates query parameters on GET /api/student-cv/details', async () => {
    const invalidSection = await request(app)
      .get('/api/student-cv/details?section_id=not-a-number')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(invalidSection.status).toBe(422);

    const invalidCv = await request(app)
      .get('/api/student-cv/details?cv=invalid')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(invalidCv.status).toBe(422);
  });
});

