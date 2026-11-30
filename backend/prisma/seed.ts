// Development seed (card 0.2): one clinic, a super-admin, the five patient types,
// and sample specialties. Safe to run again: it looks each row up before creating it.
// Run with: npm run db:seed -w @clinic/backend
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, UserRole } from '../src/generated/prisma/client';
import { hashPassword } from '../src/auth/password';

const clinicName = process.env.SEED_CLINIC_NAME ?? 'Clinic (development)';
const superAdminEmail = process.env.SEED_SUPERADMIN_EMAIL ?? 'superadmin@clinic.local';
const superAdminName = process.env.SEED_SUPERADMIN_NAME ?? 'Super Admin';

// Set SEED_SUPERADMIN_PASSWORD (at least 12 characters) to give the super-admin a password.
// Without it the account is created but cannot sign in. Rerunning with a password sets it.
const superAdminPassword = process.env.SEED_SUPERADMIN_PASSWORD;

// Discounts are 0 until super-admin sets them in card 1.2.
const patientTypes = [
  { code: 'normal', nameAr: 'عادي', nameEn: 'Normal' },
  { code: 'subscribed', nameAr: 'مشترك', nameEn: 'Subscribed' },
  { code: 'company', nameAr: 'شركة', nameEn: 'Company' },
  { code: 'discount', nameAr: 'خصم', nameEn: 'Discount' },
  { code: 'business', nameAr: 'رجال أعمال', nameEn: 'Business' },
];

const specialties = [
  { nameAr: 'طب عام', nameEn: 'General Practice' },
  { nameAr: 'طب الأطفال', nameEn: 'Pediatrics' },
  { nameAr: 'الجلدية', nameEn: 'Dermatology' },
  { nameAr: 'طب الأسنان', nameEn: 'Dentistry' },
];

async function main(): Promise<void> {
  const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!url) throw new Error('DIRECT_URL or DATABASE_URL must be set');
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

  try {
    const clinic =
      (await prisma.clinic.findFirst({ where: { name: clinicName } })) ??
      (await prisma.clinic.create({ data: { name: clinicName } }));

    if (superAdminPassword !== undefined && superAdminPassword.length < 12) {
      throw new Error('SEED_SUPERADMIN_PASSWORD must be at least 12 characters');
    }
    const passwordHash = superAdminPassword ? await hashPassword(superAdminPassword) : undefined;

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
    if (!passwordHash) {
      console.warn('SEED_SUPERADMIN_PASSWORD is not set: the super-admin cannot sign in yet.');
    }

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
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
