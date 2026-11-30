import bcrypt from 'bcryptjs';
import { prisma } from '../src/config/database';
import { CANONICAL_REPORT_HEADS } from '../src/modules/welfare/domain/enums/StudentReportHeadType';

async function ensureRole(name: string): Promise<void> {
  const existing = await prisma.institution_roles.findFirst({
    where: { name, status: { not: 'Deleted' } },
  });
  if (!existing) {
    await prisma.institution_roles.create({
      data: {
        name,
        status: 'Active',
        created_by: BigInt(1),
        updated_by: BigInt(1),
        created_at: new Date(),
        updated_at: new Date(),
      },
    });
  }
}

async function seedStudentReportHeads(): Promise<void> {
  const existingHeads = await prisma.student_report_heads.findMany({
    where: { status: { notIn: ['deleted', 'Deleted'] } },
    select: { name: true },
  });
  const existingNames = new Set(existingHeads.map((h) => h.name.trim().toLowerCase()));

  for (const name of CANONICAL_REPORT_HEADS) {
    if (!existingNames.has(name.toLowerCase())) {
      await prisma.student_report_heads.create({
        data: {
          name,
          status: 'active',
        },
      });
      existingNames.add(name.toLowerCase());
    }
  }
}

async function main(): Promise<void> {
  const adminRole = await prisma.institution_roles.upsert({
    where: { id: BigInt(1) },
    update: { name: 'Admin', status: 'Active' },
    create: {
      id: BigInt(1),
      name: 'Admin',
      status: 'Active',
      created_by: BigInt(1),
      updated_by: BigInt(1),
      created_at: new Date(),
      updated_at: new Date(),
    },
  });

  const staffRole = await prisma.institution_roles.upsert({
    where: { id: BigInt(2) },
    update: { name: 'Staff', status: 'Active' },
    create: {
      id: BigInt(2),
      name: 'Staff',
      status: 'Active',
      created_by: BigInt(1),
      updated_by: BigInt(1),
      created_at: new Date(),
      updated_at: new Date(),
    },
  });

  await ensureRole('Tutor');
  await ensureRole('Instructor');
  await seedStudentReportHeads();

  const adminPasswordHash = await bcrypt.hash('admin123', 10);
  await prisma.institution_users.upsert({
    where: { email: 'admin@knovista.com' },
    update: {},
    create: {
      role_id: adminRole.id,
      first_name: 'System',
      last_name: 'Admin',
      gender: 'Other',
      email: 'admin@knovista.com',
      username: 'admin',
      password: adminPasswordHash,
      mobile_no: '9999999999',
      status: 'Active',
      created_by: BigInt(1),
      updated_by: BigInt(1),
      created_at: new Date(),
      updated_at: new Date(),
    },
  });

  const staffPasswordHash = await bcrypt.hash('staff123', 10);
  await prisma.institution_users.upsert({
    where: { email: 'staff@knovista.com' },
    update: {},
    create: {
      role_id: staffRole.id,
      first_name: 'Knovista',
      last_name: 'Staff',
      gender: 'Other',
      email: 'staff@knovista.com',
      username: 'staff',
      password: staffPasswordHash,
      mobile_no: '9888888888',
      status: 'Active',
      created_by: BigInt(1),
      updated_by: BigInt(1),
      created_at: new Date(),
      updated_at: new Date(),
    },
  });

  const studentPasswordHash = await bcrypt.hash('student123', 10);
  await prisma.students.upsert({
    where: { email: 'student@knovista.com' },
    update: {},
    create: {
      first_name: 'John',
      last_name: 'Doe',
      gender: 'Male',
      email: 'student@knovista.com',
      username: 'student1',
      password: studentPasswordHash,
      mobile_no: '9876543210',
      status: 'Active',
      login_status: 'inactive',
      created_by: BigInt(1),
      updated_by: BigInt(1),
      created_at: new Date(),
      updated_at: new Date(),
    },
  });
}

main()
  .catch((e) => {
    process.stderr.write(`${e}\n`);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

