import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import path from 'path';
import fs from 'fs';
import { app } from '../../app';
import { env } from '../../config/env';
import { prisma } from '../../config/database';
import { passwordSessionProof } from '../../shared/utils/sessionTokens';

const ONE_PIXEL_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);

function extractPosterFilename(imageUrl: string | null | undefined): string | null {
  if (!imageUrl) {
    return null;
  }
  const parts = imageUrl.split('/storage/posters/');
  return parts[1] ?? null;
}

describe('Poster Management API Integration Tests', () => {
  const uniqueSuffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const createdPosterIds: number[] = [];
  const uploadedFilenames: string[] = [];

  let adminRoleId: bigint;
  let teamLeadRoleId: bigint;
  let tutorRoleId: bigint;

  let adminUserId: bigint;
  let teamLeadUserId: bigint;
  let tutorUserId: bigint;
  let studentId: bigint;

  let adminToken: string;
  let teamLeadToken: string;
  let tutorToken: string;
  let studentToken: string;

  let primaryPosterId: number;
  let secondaryPosterId: number;
  let initialImageFilename: string;
  let replacedImageFilename: string;

  beforeAll(async () => {
    const existingAdminRole = await prisma.institution_roles.findFirst({ where: { name: 'Admin' } });
    adminRoleId = existingAdminRole
      ? existingAdminRole.id
      : (
          await prisma.institution_roles.create({
            data: { name: 'Admin', status: 'Active', created_by: BigInt(1), updated_by: BigInt(1) },
          })
        ).id;

    const existingTeamLeadRole = await prisma.institution_roles.findFirst({ where: { name: 'Team Lead' } });
    teamLeadRoleId = existingTeamLeadRole
      ? existingTeamLeadRole.id
      : (
          await prisma.institution_roles.create({
            data: { name: 'Team Lead', status: 'Active', created_by: BigInt(1), updated_by: BigInt(1) },
          })
        ).id;

    const existingTutorRole = await prisma.institution_roles.findFirst({ where: { name: 'Tutor' } });
    tutorRoleId = existingTutorRole
      ? existingTutorRole.id
      : (
          await prisma.institution_roles.create({
            data: { name: 'Tutor', status: 'Active', created_by: BigInt(1), updated_by: BigInt(1) },
          })
        ).id;

    const adminUser = await prisma.institution_users.create({
      data: {
        role_id: adminRoleId,
        first_name: 'Poster',
        last_name: 'Admin',
        gender: 'Other',
        email: `poster.admin.${uniqueSuffix}@knovista.com`,
        mobile_no: `91${Date.now().toString().slice(-8)}`,
        username: `poster_admin_${uniqueSuffix}`,
        password: '$2a$10$hashedpasswordplaceholder',
        status: 'Active',
        created_by: BigInt(1),
        updated_by: BigInt(1),
      },
    });
    adminUserId = adminUser.id;

    const teamLeadUser = await prisma.institution_users.create({
      data: {
        role_id: teamLeadRoleId,
        first_name: 'Poster',
        last_name: 'Lead',
        gender: 'Other',
        email: `poster.lead.${uniqueSuffix}@knovista.com`,
        mobile_no: `92${Date.now().toString().slice(-8)}`,
        username: `poster_lead_${uniqueSuffix}`,
        password: '$2a$10$hashedpasswordplaceholder',
        status: 'Active',
        created_by: BigInt(1),
        updated_by: BigInt(1),
      },
    });
    teamLeadUserId = teamLeadUser.id;

    const tutorUser = await prisma.institution_users.create({
      data: {
        role_id: tutorRoleId,
        first_name: 'Poster',
        last_name: 'Tutor',
        gender: 'Other',
        email: `poster.tutor.${uniqueSuffix}@knovista.com`,
        mobile_no: `93${Date.now().toString().slice(-8)}`,
        username: `poster_tutor_${uniqueSuffix}`,
        password: '$2a$10$hashedpasswordplaceholder',
        status: 'Active',
        created_by: BigInt(1),
        updated_by: BigInt(1),
      },
    });
    tutorUserId = tutorUser.id;

    const student = await prisma.students.create({
      data: {
        first_name: 'Poster',
        last_name: 'Student',
        gender: 'Other',
        mobile_no: `94${Date.now().toString().slice(-8)}`,
        email: `poster.student.${uniqueSuffix}@knovista.com`,
        username: `poster_student_${uniqueSuffix}`,
        password: '$2a$10$hashedpasswordplaceholder',
        status: 'Active',
        created_by: adminUserId,
        updated_by: adminUserId,
      },
    });
    studentId = student.id;

    adminToken = jwt.sign(
      {
        sub: Number(adminUserId),
        prv: 'App\\Models\\InstitutionUser',
        pwd: passwordSessionProof(adminUser.password, env.JWT_SECRET),
      },
      env.JWT_SECRET,
      { expiresIn: '1h' }
    );

    teamLeadToken = jwt.sign(
      {
        sub: Number(teamLeadUserId),
        prv: 'App\\Models\\InstitutionUser',
        pwd: passwordSessionProof(teamLeadUser.password, env.JWT_SECRET),
      },
      env.JWT_SECRET,
      { expiresIn: '1h' }
    );

    tutorToken = jwt.sign(
      {
        sub: Number(tutorUserId),
        prv: 'App\\Models\\InstitutionUser',
        pwd: passwordSessionProof(tutorUser.password, env.JWT_SECRET),
      },
      env.JWT_SECRET,
      { expiresIn: '1h' }
    );

    studentToken = jwt.sign(
      {
        sub: Number(studentId),
        prv: 'App\\Models\\Student',
        pwd: passwordSessionProof(student.password, env.JWT_SECRET),
      },
      env.JWT_SECRET,
      { expiresIn: '1h' }
    );
  });

  afterAll(async () => {
    if (createdPosterIds.length > 0) {
      await prisma.posters.deleteMany({
        where: { id: { in: createdPosterIds.map((id) => BigInt(id)) } },
      });
    }

    await prisma.students.deleteMany({ where: { id: studentId } });
    await prisma.institution_users.deleteMany({
      where: { id: { in: [adminUserId, teamLeadUserId, tutorUserId] } },
    });

    const postersDir = path.join(process.cwd(), 'uploads', 'posters');
    for (const filename of uploadedFilenames) {
      const target = path.join(postersDir, filename);
      if (fs.existsSync(target)) {
        fs.unlinkSync(target);
      }
    }
  });

  it('rejects unauthenticated, student, and unauthorized staff requests', async () => {
    const unauthRes = await request(app).get('/api/posters');
    expect(unauthRes.status).toBe(401);

    const studentRes = await request(app)
      .get('/api/posters')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentRes.status).toBe(401);

    const tutorRes = await request(app)
      .get('/api/posters')
      .set('Authorization', `Bearer ${tutorToken}`);
    expect(tutorRes.status).toBe(403);

    const leadCreateRes = await request(app)
      .post('/api/posters')
      .set('Authorization', `Bearer ${teamLeadToken}`)
      .send({ title: 'Unauthorized Create' });
    expect(leadCreateRes.status).toBe(403);
  });

  it('validates create inputs and rejects invalid image uploads without leaving orphan files', async () => {
    const postersDir = path.join(process.cwd(), 'uploads', 'posters');
    const filesBefore = fs.existsSync(postersDir) ? fs.readdirSync(postersDir).length : 0;

    const missingTitleRes = await request(app)
      .post('/api/posters')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('start_date', '2026-12-01')
      .attach('image', ONE_PIXEL_PNG, { filename: 'orphan-check.png', contentType: 'image/png' });
    expect(missingTitleRes.status).toBe(422);

    const badDateOrderRes = await request(app)
      .post('/api/posters')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Bad Dates',
        start_date: '2026-12-20',
        end_date: '2026-12-10',
      });
    expect(badDateOrderRes.status).toBe(422);

    const invalidFileRes = await request(app)
      .post('/api/posters')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('title', 'Invalid File')
      .attach('image', Buffer.from('not-an-image'), { filename: 'bad.txt', contentType: 'text/plain' });
    expect(invalidFileRes.status).toBe(422);

    const filesAfter = fs.existsSync(postersDir) ? fs.readdirSync(postersDir).length : 0;
    expect(filesAfter).toBe(filesBefore);
  });

  it('creates posters with image upload and supports listing and status filtering', async () => {
    const createRes = await request(app)
      .post('/api/posters')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('title', `Holiday Offer ${uniqueSuffix}`)
      .field('start_date', '2026-12-10')
      .field('end_date', '2026-12-31')
      .field('status', 'active')
      .attach('image', ONE_PIXEL_PNG, { filename: 'holiday.png', contentType: 'image/png' });

    expect(createRes.status).toBe(201);
    expect(createRes.body.success).toBe(true);
    expect(createRes.body.data.title).toBe(`Holiday Offer ${uniqueSuffix}`);
    expect(createRes.body.data.status).toBe('active');
    expect(createRes.body.data.image).toContain('/storage/posters/');

    primaryPosterId = createRes.body.data.id;
    createdPosterIds.push(primaryPosterId);

    const filename = extractPosterFilename(createRes.body.data.image);
    expect(filename).not.toBeNull();
    if (filename) {
      initialImageFilename = filename;
      uploadedFilenames.push(filename);
      expect(fs.existsSync(path.join(process.cwd(), 'uploads', 'posters', filename))).toBe(true);
    }

    const inactiveCreateRes = await request(app)
      .post('/api/posters')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: `Inactive Notice ${uniqueSuffix}`,
        start_date: '2026-12-01',
        end_date: '2026-12-15',
        status: 'inactive',
      });

    expect(inactiveCreateRes.status).toBe(201);
    secondaryPosterId = inactiveCreateRes.body.data.id;
    createdPosterIds.push(secondaryPosterId);

    const leadListRes = await request(app)
      .get('/api/posters')
      .set('Authorization', `Bearer ${teamLeadToken}`);

    expect(leadListRes.status).toBe(200);
    expect(leadListRes.body.success).toBe(true);
    const listedIds = (leadListRes.body.data as Array<{ id: number }>).map((item) => item.id);
    expect(listedIds).toContain(primaryPosterId);
    expect(listedIds).toContain(secondaryPosterId);

    const inactiveFilterRes = await request(app)
      .get('/api/posters?status=inactive')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(inactiveFilterRes.status).toBe(200);
    const filteredIds = (inactiveFilterRes.body.data as Array<{ id: number }>).map((item) => item.id);
    expect(filteredIds).toContain(secondaryPosterId);
    expect(filteredIds).not.toContain(primaryPosterId);
  });

  it('updates poster metadata, replaces image, and deletes previous image file', async () => {
    const invalidRangeRes = await request(app)
      .post(`/api/posters/${primaryPosterId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ end_date: '2026-12-01' });
    expect(invalidRangeRes.status).toBe(422);

    const updateRes = await request(app)
      .post(`/api/posters/${primaryPosterId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .field('title', `Holiday Offer Updated ${uniqueSuffix}`)
      .field('status', 'active')
      .attach('image', ONE_PIXEL_PNG, { filename: 'holiday-v2.png', contentType: 'image/png' });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.success).toBe(true);
    expect(updateRes.body.data.title).toBe(`Holiday Offer Updated ${uniqueSuffix}`);

    const newFilename = extractPosterFilename(updateRes.body.data.image);
    expect(newFilename).not.toBeNull();
    expect(newFilename).not.toBe(initialImageFilename);

    if (newFilename) {
      replacedImageFilename = newFilename;
      uploadedFilenames.push(newFilename);
      expect(fs.existsSync(path.join(process.cwd(), 'uploads', 'posters', newFilename))).toBe(true);
    }

    expect(fs.existsSync(path.join(process.cwd(), 'uploads', 'posters', initialImageFilename))).toBe(false);

    const staticRes = await request(app).get(`/storage/posters/${replacedImageFilename}`);
    expect(staticRes.status).toBe(200);

    const putRes = await request(app)
      .put(`/api/posters/${primaryPosterId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: `Holiday Offer PUT ${uniqueSuffix}` });
    expect(putRes.status).toBe(200);
    expect(putRes.body.data.title).toBe(`Holiday Offer PUT ${uniqueSuffix}`);
  });

  it('soft-deletes poster and excludes it from subsequent listings and mutations', async () => {
    const deleteRes = await request(app)
      .delete(`/api/posters/${primaryPosterId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.success).toBe(true);
    expect(deleteRes.body.message).toBe('Poster removed');

    const dbPoster = await prisma.posters.findUnique({ where: { id: BigInt(primaryPosterId) } });
    expect(dbPoster?.status).toBe('deleted');

    const listAfterDelete = await request(app)
      .get('/api/posters')
      .set('Authorization', `Bearer ${adminToken}`);
    const idsAfterDelete = (listAfterDelete.body.data as Array<{ id: number }>).map((item) => item.id);
    expect(idsAfterDelete).not.toContain(primaryPosterId);

    const updateDeletedRes = await request(app)
      .post(`/api/posters/${primaryPosterId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Should Fail' });
    expect(updateDeletedRes.status).toBe(404);

    const deleteAgainRes = await request(app)
      .delete(`/api/posters/${primaryPosterId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteAgainRes.status).toBe(404);
  });
});

