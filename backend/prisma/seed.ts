// Development seed (card 0.2, password added in 0.3): one clinic, a super-admin,
// the five patient types, and sample specialties. Safe to run again: each row is
// looked up before it is created.
//
// Run with: npm run db:seed -w @clinic/backend
// Set SEED_SUPERADMIN_PASSWORD in backend/.env (at least 12 characters) to give the
// super-admin a password. Without it the account is created but cannot sign in.
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, UserRole } from '../src/generated/prisma/client';
import { hashPassword } from '../src/auth/password';

const clinicName = process.env.SEED_CLINIC_NAME || 'Clinic (development)';
const superAdminEmail = process.env.SEED_SUPERADMIN_EMAIL || 'superadmin@clinic.local';
const superAdminName = process.env.SEED_SUPERADMIN_NAME || 'Super Admin';

// Empty means not set. A blank line in .env should not count as a password.
const superAdminPassword = process.env.SEED_SUPERADMIN_PASSWORD || undefined;

// Discounts are 0 until super-admin sets them in card 1.2.
const patientTypes: { code: string; nameAr: string; nameEn: string; requiresOrganizationName?: boolean }[] = [
  { code: 'normal', nameAr: 'عادي', nameEn: 'Normal' },
  { code: 'subscribed', nameAr: 'مشترك', nameEn: 'Subscribed' },
  { code: 'company', nameAr: 'شركة', nameEn: 'Company', requiresOrganizationName: true },
  { code: 'discount', nameAr: 'خصم', nameEn: 'Discount' },
  { code: 'business', nameAr: 'رجال أعمال', nameEn: 'Business', requiresOrganizationName: true },
];

const specialties = [
  { nameAr: 'طب عام', nameEn: 'General Practice', emoji: '🩺' },
  { nameAr: 'طب الأطفال', nameEn: 'Pediatrics', emoji: '🧸' },
  { nameAr: 'الجلدية', nameEn: 'Dermatology', emoji: '🧴' },
  { nameAr: 'طب الأسنان', nameEn: 'Dentistry', emoji: '🦷' },
];

/** Stops with one clear line. Never prints secret values. */
function fail(message: string): never {
  console.error(`\nSeed stopped: ${message}\n`);
  process.exit(1);
}

function describeDatabaseError(error: unknown): string {
  const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
  const message = error instanceof Error ? error.message : String(error);
  if (code === 'P1001' || /Can't reach database|ECONNREFUSED|ENOTFOUND|timeout/i.test(message)) {
    return 'Could not reach the database. Check DIRECT_URL in backend/.env (use the session pooler on port 5432) and your network connection.';
  }
  if (code === 'P1000' || /Authentication failed/i.test(message)) {
    return 'The database rejected the login. Check the password in DIRECT_URL.';
  }
  if (code === 'P2021' || /does not exist in the current database/i.test(message)) {
    return 'A table is missing. Run npm run db:deploy first.';
  }
  return message;
}

async function main(): Promise<void> {
  const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!url) {
    fail(`DIRECT_URL is not set. Add it to backend/.env (looked in ${process.cwd()}).`);
  }
  if (superAdminPassword !== undefined && superAdminPassword.length < 12) {
    fail('SEED_SUPERADMIN_PASSWORD must be at least 12 characters. Fix it in backend/.env, or delete the line to seed without a password.');
  }

  const passwordHash = superAdminPassword ? await hashPassword(superAdminPassword) : undefined;
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

  try {
    const clinic =
      (await prisma.clinic.findFirst({ where: { name: clinicName } })) ??
      (await prisma.clinic.create({ data: { name: clinicName } }));

    await prisma.user.upsert({
      where: { clinicId_email: { clinicId: clinic.id, email: superAdminEmail } },
      update: passwordHash ? { passwordHash } : {},
      create: {
        clinicId: clinic.id,
        email: superAdminEmail,
        fullName: superAdminName,
        role: UserRole.super_admin,
        passwordHash,
      },
    });

    for (const type of patientTypes) {
      await prisma.patientType.upsert({
        where: { clinicId_code: { clinicId: clinic.id, code: type.code } },
        update: {},
        create: { clinicId: clinic.id, ...type },
      });
    }

    for (const specialty of specialties) {
      await prisma.specialty.upsert({
        where: { clinicId_nameEn: { clinicId: clinic.id, nameEn: specialty.nameEn } },
        update: {},
        create: { clinicId: clinic.id, ...specialty },
      });
    }

    console.log(
      `Seeded clinic "${clinic.name}": 1 super-admin, ${patientTypes.length} patient types, ${specialties.length} specialties.`,
    );
    if (!passwordHash) {
      console.warn('SEED_SUPERADMIN_PASSWORD is not set: the super-admin cannot sign in yet.');
    }
  } catch (error) {
    fail(describeDatabaseError(error));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  fail(error instanceof Error ? error.message : String(error));
});
