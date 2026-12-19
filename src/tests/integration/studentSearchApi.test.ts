import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../../app';
import { prisma } from '../../config/database';
import { env } from '../../config/env';
import { passwordSessionProof } from '../../shared/utils/sessionTokens';

describe('GET /api/students/search Integration Tests', () => {
  const uniqueSuffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;

  let adminRoleId: bigint;
  let tutorRoleId: bigint;
  let placementRoleId: bigint;

  let adminUserId: bigint;
  let tutorUserId: bigint;
  let placementUserId: bigint;

  let student1Id: bigint;
  let student2Id: bigint;
  let programId: bigint;
  let sectionId: bigint;
  let batch1Id: bigint;
  let batch2Id: bigint;
  let enrollment1Id: bigint;
  let enrollment2Id: bigint;

  let placementToken: string;
  let tutorToken: string;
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
          last_name: 'SearchStaff',
          gender: 'Other',
          email: `${prefix}.${uniqueSuffix}@knovista.com`,
          username: `${prefix}_${uniqueSuffix}`,
          password: 'hashed-password-placeholder',
          status: 'Active',
          created_by: BigInt(1),
          updated_by: BigInt(1),
        },
      });

    const adminUser = await createStaff(adminRoleId, 'ssadmin');
    const tutorUser = await createStaff(tutorRoleId, 'sstutor');
    const placementUser = await createStaff(placementRoleId, 'ssplacement');

    adminUserId = adminUser.id;
    tutorUserId = tutorUser.id;
    placementUserId = placementUser.id;

    const student1 = await prisma.students.create({
      data: {
        first_name: `AlphaSearch${uniqueSuffix}`,
        last_name: 'StudentOne',
        gender: 'Female',
        mobile_no: '9333300001',
        email: `alpha.search.${uniqueSuffix}@knovista.com`,
        username: `alphasearch_${uniqueSuffix}`,
        password: 'hashed-password-placeholder',
        status: 'Active',
        login_status: 'active',
        created_by: adminUserId,
        updated_by: adminUserId,
      },
    });
    student1Id = student1.id;

    const student2 = await prisma.students.create({
      data: {
        first_name: `BetaSearch${uniqueSuffix}`,
        last_name: 'StudentTwo',
        gender: 'Male',
        mobile_no: '9333300002',
        email: `beta.search.${uniqueSuffix}@knovista.com`,
        username: `betasearch_${uniqueSuffix}`,
        password: 'hashed-password-placeholder',
        status: 'Active',
        login_status: 'inactive',
        created_by: adminUserId,
        updated_by: adminUserId,
      },
    });
    student2Id = student2.id;

    const program = await prisma.programs.create({
      data: {
        code: `SSP-${uniqueSuffix.slice(-8)}`,
        name: `Search Program ${uniqueSuffix}`,
        language: 'English',
        status: 'Active',
        created_by: adminUserId,
        updated_by: adminUserId,
      },
    });
    programId = program.id;

    const section = await prisma.sections.create({
      data: {
        code: `SSS-${uniqueSuffix.slice(-8)}`,
        program_id: programId,
        name: `Search Section ${uniqueSuffix}`,
        amount: 4999,
        status: 'Active',
        created_by: adminUserId,
        updated_by: adminUserId,
      },
    });
    sectionId = section.id;

    const batch1 = await prisma.program_section_batches.create({
      data: {
        section_id: sectionId,
        batch_name: `Search Batch 1 ${uniqueSuffix}`,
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
        batch_name: `Search Batch 2 ${uniqueSuffix}`,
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
        start_date: new Date('2026-01-10'),
        end_date: new Date('2026-06-10'),
        status: 'active',
        created_by: adminUserId,
        updated_by: adminUserId,
      },
    });
    enrollment1Id = enrollment1.id;

    const enrollment2 = await prisma.student_sections.create({
      data: {
        student_id: student2Id,
        batch_id: batch2Id,
        start_date: new Date('2026-02-10'),
        end_date: new Date('2026-07-10'),
        status: 'active',
        created_by: adminUserId,
        updated_by: adminUserId,
      },
    });
    enrollment2Id = enrollment2.id;

    placementToken = jwt.sign(
      {
        sub: Number(placementUserId),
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

    studentToken = jwt.sign(
      {
        sub: Number(student1Id),
        prv: 'App\\Models\\Student',
        pwd: passwordSessionProof('hashed-password-placeholder', env.JWT_SECRET),
      },
      env.JWT_SECRET,
      { expiresIn: '1h', algorithm: 'HS256' }
    );
  });

  afterAll(async () => {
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
      where: { id: { in: [adminUserId, tutorUserId, placementUserId] } },
    });
  });

  it('rejects unauthenticated and student requests to GET /api/students/search', async () => {
    const noAuth = await request(app).get('/api/students/search');
    expect(noAuth.status).toBe(401);

    const studentRes = await request(app)
      .get('/api/students/search')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentRes.status).toBe(401);
  });

  it('searches students for Placement Officer with section/batch filters and optional pagination', async () => {
    const searchAll = await request(app)
      .get(`/api/students/search?section_id=${Number(sectionId)}`)
      .set('Authorization', `Bearer ${placementToken}`);

    expect(searchAll.status).toBe(200);
    expect(searchAll.body.success).toBe(true);
    expect(searchAll.body.data).toHaveLength(2);
    expect(searchAll.body.pagination).toBeUndefined();

    const filtered = await request(app)
      .get(`/api/students/search?firstname=AlphaSearch${uniqueSuffix}&batch_id=${Number(batch1Id)}`)
      .set('Authorization', `Bearer ${placementToken}`);

    expect(filtered.status).toBe(200);
    expect(filtered.body.data).toHaveLength(1);
    expect(filtered.body.data[0]).toMatchObject({
      id: Number(student1Id),
      full_name: `AlphaSearch${uniqueSuffix} StudentOne`,
      email: `alpha.search.${uniqueSuffix}@knovista.com`,
    });
    expect(filtered.body.data[0].sections[0]).toMatchObject({
      student_section_id: Number(enrollment1Id),
      batch_id: Number(batch1Id),
      section_id: Number(sectionId),
      section_amount: 4999,
      expected_start_date: '2026-01-10',
      expected_end_date: '2026-06-10',
    });

    const paginated = await request(app)
      .get(`/api/students/search?section_id=${Number(sectionId)}&page=1&per_page=1`)
      .set('Authorization', `Bearer ${placementToken}`);

    expect(paginated.status).toBe(200);
    expect(paginated.body.data).toHaveLength(1);
    expect(paginated.body.pagination).toMatchObject({
      current_page: 1,
      per_page: 1,
      total: 2,
      last_page: 2,
    });
  });

  it('scopes Tutor search results to assigned batch students only', async () => {
    const tutorRes = await request(app)
      .get(`/api/students/search?section_id=${Number(sectionId)}`)
      .set('Authorization', `Bearer ${tutorToken}`);

    expect(tutorRes.status).toBe(200);
    expect(tutorRes.body.data).toHaveLength(1);
    expect(tutorRes.body.data[0].id).toBe(Number(student1Id));
  });
});

