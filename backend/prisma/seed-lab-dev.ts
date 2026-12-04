// Dev sample lab tests for testing lab booking (card 12.2). Adds a few sample tests to the dev clinic.
// For testing on a dev database only. Never run it on production. The lab test page (card 12.8) manages real tests.
//
// Run with: DEV_SEED_CONFIRM=yes npm run db:seed:lab -w @clinic/backend
// It does nothing when the clinic already has lab tests.

import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';

const SAMPLE_TESTS = [
  { nameAr: 'تحليل صورة دم كاملة (عينة)', nameEn: 'Complete blood count (sample)', price: 150 },
  { nameAr: 'سكر صائم (عينة)', nameEn: 'Fasting blood sugar (sample)', price: 60 },
  { nameAr: 'وظائف الكلى (عينة)', nameEn: 'Kidney function (sample)', price: 220 },
  { nameAr: 'فيتامين د (عينة)', nameEn: 'Vitamin D (sample)', price: 400 },
];

async function main(): Promise<void> {
  if (process.env.DEV_SEED_CONFIRM !== 'yes') {
    throw new Error('Set DEV_SEED_CONFIRM=yes to add the sample lab tests.');
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('The sample lab tests do not run in production.');
  }
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL ?? '' });
  const prisma = new PrismaClient({ adapter });
  try {
    const clinic = await prisma.clinic.findFirst({ orderBy: { createdAt: 'asc' } });
    if (!clinic) throw new Error('No clinic yet. Run npm run db:seed first.');
    if (await prisma.labTest.findFirst({ where: { clinicId: clinic.id } })) {
      console.log('The clinic already has lab tests. Nothing to do.');
      return;
    }
    await prisma.labTest.createMany({
      data: SAMPLE_TESTS.map((t) => ({ clinicId: clinic.id, ...t })),
    });
    console.log(`Added ${SAMPLE_TESTS.length} sample lab tests.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(
    `\nSample lab tests stopped: ${error instanceof Error ? error.message : String(error)}\n`,
  );
  process.exit(1);
});
