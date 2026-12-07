// Dev test doctors: adds 7 fake doctors (doctor5 to doctor11) with specialties, weekly hours, prices and slot lengths,
// so the doctor cards and the booking calendar have varied data to test. Names are clearly fake ("Dr. Demo ...").
// For testing on a dev database only. Never run it on production.
//
// Run with: DEV_SEED_CONFIRM=yes npm run db:seed:doctors -w @clinic/backend
// Needs npm run db:seed first (clinic and specialties). It does not touch the other dev demo data, and it does
// nothing when these doctors are already there.
//
// Test logins: doctor5@dev.clinic.local ... doctor11@dev.clinic.local, all with the dev password below.
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, UserRole } from '../src/generated/prisma/client';
import { hashPassword } from '../src/auth/password';

const DEV_PASSWORD = 'DevTest2026!';

/** Weekdays: 0 = Sunday ... 6 = Saturday. Ranges are clinic-local minutes from midnight. */
const DOCTORS: {
  n: number;
  name: string;
  specialty: string;
  price: number | null;
  consultation: number | null;
  slot: number;
  days: number[];
  ranges: [number, number][];
}[] = [
  {
    n: 5,
    name: 'Dr. Demo Karim',
    specialty: 'General Practice',
    price: 200,
    consultation: 100,
    slot: 20,
    days: [0, 1, 2, 3, 4],
    ranges: [[10 * 60, 14 * 60]],
  },
  {
    n: 6,
    name: 'Dr. Demo Nour',
    specialty: 'Pediatrics',
    price: 350,
    consultation: null,
    slot: 30,
    days: [1, 3, 4],
    ranges: [[16 * 60, 21 * 60]],
  },
  {
    n: 7,
    name: 'Dr. Demo Youssef',
    specialty: 'Dermatology',
    price: 450,
    consultation: 250,
    slot: 30,
    days: [6, 0, 1, 2, 3],
    ranges: [[9 * 60, 13 * 60]],
  },
  {
    n: 8,
    name: 'Dr. Demo Hala',
    specialty: 'Dentistry',
    price: 180,
    consultation: null,
    slot: 30,
    days: [0, 2],
    ranges: [[18 * 60, 22 * 60]],
  },
  {
    n: 9,
    name: 'Dr. Demo Tarek',
    specialty: 'Dermatology',
    price: 500,
    consultation: 300,
    slot: 45,
    days: [0, 1, 2, 3, 4],
    ranges: [[8 * 60, 12 * 60]],
  },
  {
    n: 10,
    name: 'Dr. Demo Rana',
    specialty: 'Pediatrics',
    price: 275,
    consultation: 150,
    slot: 30,
    days: [4, 6],
    ranges: [[12 * 60, 20 * 60]],
  },
  // Two hour ranges on the same day, so the schedule shows a split day.
  {
    n: 11,
    name: 'Dr. Demo Samir',
    specialty: 'Dentistry',
    price: 120,
    consultation: null,
    slot: 20,
    days: [0, 1, 2, 3, 4],
    ranges: [
      [10 * 60, 13 * 60],
      [17 * 60, 20 * 60],
    ],
  },
];

async function main(): Promise<void> {
  if (process.env.DEV_SEED_CONFIRM !== 'yes') {
    throw new Error('Set DEV_SEED_CONFIRM=yes to add the dev test doctors.');
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('The dev test doctors do not run in production.');
  }
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL ?? '' });
  const prisma = new PrismaClient({ adapter });
  try {
    const clinic = await prisma.clinic.findFirst({ orderBy: { createdAt: 'asc' } });
    if (!clinic) throw new Error('No clinic yet. Run npm run db:seed first.');
    if (
      await prisma.user.findFirst({
        where: { clinicId: clinic.id, email: `doctor${DOCTORS[0].n}@dev.clinic.local` },
      })
    ) {
      console.log('The dev test doctors are already here. Nothing to do.');
      return;
    }
    const specialties = await prisma.specialty.findMany({ where: { clinicId: clinic.id } });
    const specialtyByName = new Map(specialties.map((s) => [s.nameEn, s]));
    const devHash = await hashPassword(DEV_PASSWORD);

    // One transaction, so a failure leaves no half-added doctor behind.
    await prisma.$transaction(async (tx) => {
      for (const d of DOCTORS) {
        const specialty = specialtyByName.get(d.specialty);
        if (!specialty)
          throw new Error(`Specialty "${d.specialty}" is missing. Run npm run db:seed first.`);
        const user = await tx.user.create({
          data: {
            clinicId: clinic.id,
            email: `doctor${d.n}@dev.clinic.local`,
            fullName: d.name,
            role: UserRole.doctor,
            passwordHash: devHash,
          },
        });
        const doctor = await tx.doctor.create({
          data: {
            clinicId: clinic.id,
            userId: user.id,
            specialtyId: specialty.id,
            price: d.price,
            consultationPrice: d.consultation,
            slotMinutes: d.slot,
          },
        });
        const rows = d.days.flatMap((weekday) =>
          d.ranges.map(([startMinute, endMinute]) => ({
            clinicId: clinic.id,
            doctorId: doctor.id,
            weekday,
            startMinute,
            endMinute,
          })),
        );
        await tx.doctorSchedule.createMany({ data: rows });
      }
    });
    console.log(
      `Added ${DOCTORS.length} dev test doctors: doctor5@ to doctor${DOCTORS[DOCTORS.length - 1].n}@dev.clinic.local.`,
    );
    console.log(`Password for these accounts: ${DEV_PASSWORD}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(
    `\nDev test doctors stopped: ${error instanceof Error ? error.message : String(error)}\n`,
  );
  process.exit(1);
});
