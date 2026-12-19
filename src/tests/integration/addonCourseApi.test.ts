import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { app } from '../../app';
import { env } from '../../config/env';
import { prisma } from '../../config/database';
import { passwordSessionProof } from '../../shared/utils/sessionTokens';

describe('Addon Course API Integration Tests', () => {
  const uniqueSuffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;

  let adminRoleId: bigint;
  let tutorRoleId: bigint;
  let adminUserId: bigint;
  let tutorUserId: bigint;
  let studentId: bigint;
  let otherStudentId: bigint;

  let adminToken: string;
  let tutorToken: string;
  let studentToken: string;

  let createdCourseId: number;
  let firstVideoId: number;
  let secondVideoId: number;

  beforeAll(async () => {
    const existingAdminRole = await prisma.institution_roles.findFirst({ where: { name: 'Admin' } });
    adminRoleId = existingAdminRole
      ? existingAdminRole.id
      : (
          await prisma.institution_roles.create({
            data: { name: 'Admin', status: 'Active', created_by: BigInt(1), updated_by: BigInt(1) },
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
        first_name: 'Addon',
        last_name: 'Admin',
        gender: 'Other',
        email: `addon.admin.${uniqueSuffix}@knovista.com`,
        mobile_no: `91${Date.now().toString().slice(-8)}`,
        username: `addon_admin_${uniqueSuffix}`,
        password: '$2a$10$hashedpasswordplaceholder',
        status: 'Active',
        created_by: BigInt(1),
        updated_by: BigInt(1),
      },
    });
    adminUserId = adminUser.id;

    const tutorUser = await prisma.institution_users.create({
      data: {
        role_id: tutorRoleId,
        first_name: 'Addon',
        last_name: 'Tutor',
        gender: 'Other',
        email: `addon.tutor.${uniqueSuffix}@knovista.com`,
        mobile_no: `92${Date.now().toString().slice(-8)}`,
        username: `addon_tutor_${uniqueSuffix}`,
        password: '$2a$10$hashedpasswordplaceholder',
        status: 'Active',
        created_by: BigInt(1),
        updated_by: BigInt(1),
      },
    });
    tutorUserId = tutorUser.id;

    const student = await prisma.students.create({
      data: {
        first_name: 'Addon',
        last_name: 'Student',
        gender: 'Other',
        mobile_no: `93${Date.now().toString().slice(-8)}`,
        email: `addon.student.${uniqueSuffix}@knovista.com`,
        username: `addon_student_${uniqueSuffix}`,
        password: '$2a$10$hashedpasswordplaceholder',
        status: 'Active',
        created_by: adminUserId,
        updated_by: adminUserId,
      },
    });
    studentId = student.id;

    const otherStudent = await prisma.students.create({
      data: {
        first_name: 'Other',
        last_name: 'Student',
        gender: 'Other',
        mobile_no: `94${Date.now().toString().slice(-8)}`,
        email: `addon.other.${uniqueSuffix}@knovista.com`,
        username: `addon_other_${uniqueSuffix}`,
        password: '$2a$10$hashedpasswordplaceholder',
        status: 'Active',
        created_by: adminUserId,
        updated_by: adminUserId,
      },
    });
    otherStudentId = otherStudent.id;

    adminToken = jwt.sign(
      {
        sub: Number(adminUserId),
        prv: 'App\\Models\\InstitutionUser',
        pwd: passwordSessionProof(adminUser.password, env.JWT_SECRET),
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
    if (createdCourseId) {
      await prisma.addon_courses.deleteMany({ where: { id: BigInt(createdCourseId) } });
    }
    await prisma.students.deleteMany({ where: { id: { in: [studentId, otherStudentId] } } });
    await prisma.institution_users.deleteMany({
      where: { id: { in: [adminUserId, tutorUserId] } },
    });
  });

  it('denies non-privileged staff from creating an addon course', async () => {
    const res = await request(app)
      .post('/api/addon-courses')
      .set('Authorization', `Bearer ${tutorToken}`)
      .send({ name: 'Unauthorized Course' });

    expect(res.status).toBe(403);
  });

  it('creates, lists, and fetches an addon course as Admin', async () => {
    const createRes = await request(app)
      .post('/api/addon-courses')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `TypeScript Mastery ${uniqueSuffix}`,
        description: 'Deep dive into TS',
        status: 'Active',
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.success).toBe(true);
    createdCourseId = createRes.body.data.id;
    expect(createdCourseId).toBeGreaterThan(0);

    const listRes = await request(app)
      .get('/api/addon-courses')
      .set('Authorization', `Bearer ${tutorToken}`)
      .query({ name: uniqueSuffix });

    expect(listRes.status).toBe(200);
    expect(listRes.body.data.some((c: { id: number }) => c.id === createdCourseId)).toBe(true);
    expect(listRes.body.pagination).toBeDefined();

    const showRes = await request(app)
      .get(`/api/addon-courses/${createdCourseId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(showRes.status).toBe(200);
    expect(showRes.body.data.name).toContain(uniqueSuffix);
  });

  it('appends, lists, and updates videos on the addon course', async () => {
    const addRes = await request(app)
      .post(`/api/addon-courses/${createdCourseId}/videos`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        videos: [
          { title: 'Lesson 1', dyntube_video_id: 'dt_lesson_1', duration: 180, status: 'Active' },
          { title: 'Lesson 2', dyntube_video_id: 'dt_lesson_2', duration: 240, status: 'Active' },
        ],
      });

    expect(addRes.status).toBe(201);
    expect(addRes.body.data.added_videos).toHaveLength(2);
    firstVideoId = addRes.body.data.added_videos[0].id;
    secondVideoId = addRes.body.data.added_videos[1].id;

    const listVideosRes = await request(app)
      .get(`/api/addon-courses/${createdCourseId}/videos`)
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ title: 'Lesson' });

    expect(listVideosRes.status).toBe(200);
    expect(listVideosRes.body.data).toHaveLength(2);
    expect(listVideosRes.body.course.id).toBe(createdCourseId);

    const updateVideoRes = await request(app)
      .put(`/api/addon-courses/${createdCourseId}/videos/${firstVideoId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ videos: [{ title: 'Lesson 1 Updated', duration: 200 }] });

    expect(updateVideoRes.status).toBe(200);
    expect(updateVideoRes.body.data.title).toBe('Lesson 1 Updated');
    expect(updateVideoRes.body.data.duration).toBe(200);
  });

  it('supports student listing, starting, video completion, and staff progress tracking', async () => {
    const studentListRes = await request(app)
      .get('/api/student/addon-courses')
      .set('Authorization', `Bearer ${studentToken}`)
      .query({ name: uniqueSuffix });

    expect(studentListRes.status).toBe(200);
    expect(studentListRes.body.data).toHaveLength(1);
    expect(studentListRes.body.data[0].videos_count).toBe(2);

    const startRes = await request(app)
      .post(`/api/student/addon-courses/${createdCourseId}/start`)
      .set('Authorization', `Bearer ${studentToken}`);

    expect(startRes.status).toBe(201);
    expect(startRes.body.data.status).toBe('in_progress');

    const repeatStartRes = await request(app)
      .post(`/api/student/addon-courses/${createdCourseId}/start`)
      .set('Authorization', `Bearer ${studentToken}`);

    expect(repeatStartRes.status).toBe(200);

    const idorRes = await request(app)
      .post('/api/addon-courses/videos/complete')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        student_id: Number(otherStudentId),
        addon_course_id: createdCourseId,
        addon_course_video_id: firstVideoId,
      });

    expect(idorRes.status).toBe(403);

    const completeFirstRes = await request(app)
      .post('/api/addon-courses/videos/complete')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        student_id: Number(studentId),
        addon_course_id: createdCourseId,
        addon_course_video_id: firstVideoId,
      });

    expect(completeFirstRes.status).toBe(200);
    expect(completeFirstRes.body.data.completed_videos).toBe(1);
    expect(completeFirstRes.body.data.student_addon_course.status).toBe('in_progress');

    const completeSecondRes = await request(app)
      .post('/api/addon-courses/videos/complete')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        student_id: Number(studentId),
        addon_course_id: createdCourseId,
        addon_course_video_id: secondVideoId,
      });

    expect(completeSecondRes.status).toBe(200);
    expect(completeSecondRes.body.data.completed_videos).toBe(2);
    expect(completeSecondRes.body.data.student_addon_course.status).toBe('completed');

    const studentVideosRes = await request(app)
      .get(`/api/student/addon-courses/${createdCourseId}/videos`)
      .set('Authorization', `Bearer ${studentToken}`);

    expect(studentVideosRes.status).toBe(200);
    expect(studentVideosRes.body.data.completed_videos).toBe(2);
    expect(studentVideosRes.body.data.last_completed_video_id).toBe(secondVideoId);

    const studentsRes = await request(app)
      .get(`/api/addon-courses/${createdCourseId}/students`)
      .set('Authorization', `Bearer ${adminToken}`)
      .query({ status: 'completed' });

    expect(studentsRes.status).toBe(200);
    expect(studentsRes.body.data).toHaveLength(1);
    expect(studentsRes.body.data[0].completion_percentage).toBe(100);
  });

  it('updates course with video sync and soft-deletes video and course', async () => {
    const syncUpdateRes = await request(app)
      .post(`/api/addon-courses/${createdCourseId}/update`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `TypeScript Mastery Updated ${uniqueSuffix}`,
        videos: [
          {
            id: firstVideoId,
            title: 'Lesson 1 Final',
            dyntube_video_id: 'dt_lesson_1',
            status: 'Active',
          },
        ],
      });

    expect(syncUpdateRes.status).toBe(200);
    expect(syncUpdateRes.body.data.videos).toHaveLength(1);

    const deleteVideoRes = await request(app)
      .delete(`/api/addon-courses/${createdCourseId}/videos/${firstVideoId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(deleteVideoRes.status).toBe(200);
    expect(deleteVideoRes.body.data.videos).toHaveLength(0);

    const deleteCourseRes = await request(app)
      .delete(`/api/addon-courses/${createdCourseId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(deleteCourseRes.status).toBe(200);

    const showAfterDeleteRes = await request(app)
      .get(`/api/addon-courses/${createdCourseId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(showAfterDeleteRes.status).toBe(404);
  });
});
