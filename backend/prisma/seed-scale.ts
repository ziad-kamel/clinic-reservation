// Scale seed for card 9.4 (SRS 9.4): 50 doctors, about 300 patients, and a month of visits either side of today,
// with snapshots, some ratings, and some offers. For testing performance only. Never run it on production.
//
// Run with: SEED_SCALE_CONFIRM=yes npm run db:seed:scale -w @clinic/backend
// It stops if the database already has the scale data, or if NODE_ENV is production.
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, UserRole } from '../src/generated/prisma/client';
import { hashPassword } from '../src/auth/password';
import { priceBreakdown } from '../src/appointments/pricing';
import { zonedTimeToUtc } from '../src/doctors/timezone';

const DOCTORS = 50;
const PATIENTS = 300;
const DAYS_BACK = 30;
const DAYS_AHEAD = 14;
const VISITS_PER_DOCTOR_PER_DAY = 3;

const FIRST = [
  'Ahmed',
  'Mona',
  'Omar',
  'Salma',
  'Karim',
  'Nour',
  'Youssef',
  'Hana',
  'Tarek',
  'Dina',
  'Ali',
  'Rana',
];
const LAST = [
  'Hassan',
  'Ibrahim',
  'Mostafa',
  'Fathy',
  'Saad',
  'Zaki',
  'Adel',
  'Samir',
  'Ramy',
  'Lotfy',
];

/** A small deterministic generator, so the same seed gives the same data every run. */
function rng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function dateStrings(from: number, to: number): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d++) {
    out.push(new Date(Date.UTC(2026, 0, 1) + d * 86_400_000).toISOString().slice(0, 10));
  }
  return out;
}

async function main(): Promise<void> {
  if (process.env.SEED_SCALE_CONFIRM !== 'yes') {
    throw new Error(
      'Set SEED_SCALE_CONFIRM=yes to run the scale seed (it writes about 6,000 rows).',
    );
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('The scale seed does not run in production.');
  }
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL ?? '' });
  const prisma = new PrismaClient({ adapter });
  try {
    const clinic = await prisma.clinic.findFirst({ orderBy: { createdAt: 'asc' } });
    if (!clinic) throw new Error('No clinic yet. Run npm run db:seed first.');
    if (
      await prisma.user.findFirst({
        where: { clinicId: clinic.id, email: 'scale.doctor001@clinic.local' },
      })
    ) {
      console.log('The scale data is already here. Nothing to do.');
      return;
    }

    const random = rng(20261202);
    const pick = <T>(list: T[]): T => list[Math.floor(random() * list.length)];
    const specialties = await prisma.specialty.findMany({ where: { clinicId: clinic.id } });
    const types = await prisma.patientType.findMany({ where: { clinicId: clinic.id } });
    if (specialties.length === 0 || types.length === 0)
      throw new Error('Run npm run db:seed first.');
    const passwordHash = await hashPassword('scale-password-only-for-tests');

    // Doctors: a user, a doctor row, a Sunday to Thursday schedule, a price and a slot length.
    const doctorRows = [];
    for (let i = 1; i <= DOCTORS; i++) {
      const user = await prisma.user.create({
        data: {
          clinicId: clinic.id,
          email: `scale.doctor${String(i).padStart(3, '0')}@clinic.local`,
          fullName: `Dr. ${pick(FIRST)} ${pick(LAST)} ${i}`,
          role: UserRole.doctor,
          passwordHash,
        },
      });
      const doctor = await prisma.doctor.create({
        data: {
          clinicId: clinic.id,
          userId: user.id,
          specialtyId: specialties[i % specialties.length].id,
          price: 200 + Math.floor(random() * 15) * 50,
          slotMinutes: pick([15, 20, 30]),
        },
      });
      await prisma.doctorSchedule.createMany({
        data: [0, 1, 2, 3, 4].map((weekday) => ({
          clinicId: clinic.id,
          doctorId: doctor.id,
          weekday,
          startMinute: 9 * 60,
          endMinute: 17 * 60,
        })),
      });
      doctorRows.push(doctor);
    }
    console.log(`doctors: ${doctorRows.length}`);

    // Patients: spread over the patient types, with an invented phone number each.
    const patientRows = [];
    for (let i = 0; i < PATIENTS; i++) {
      patientRows.push({
        clinicId: clinic.id,
        patientTypeId: pick(types).id,
        phone: `0100${String(1000000 + i).padStart(7, '0')}`,
        fullName: `${pick(FIRST)} ${pick(LAST)} ${i}`,
        consentWhatsapp: random() < 0.5,
      });
    }
    await prisma.patient.createMany({ data: patientRows });
    const patients = await prisma.patient.findMany({
      where: { clinicId: clinic.id, phone: { startsWith: '0100' } },
      select: { id: true, patientType: { select: { discountPercent: true } } },
    });
    console.log(`patients: ${patients.length}`);

    // Visits: a window of days around today. Past visits are completed, cancelled or no-show. Future ones are booked.
    const today = new Date();
    const todayIndex = Math.floor(
      (Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()) -
        Date.UTC(2026, 0, 1)) /
        86_400_000,
    );
    const days = dateStrings(todayIndex - DAYS_BACK, todayIndex + DAYS_AHEAD);
    const offer = await prisma.offer.create({
      data: {
        clinicId: clinic.id,
        titleAr: 'عرض الشتاء',
        titleEn: 'Winter offer',
        descriptionAr: 'خصم على كل الحجوزات',
        descriptionEn: 'Off every booking',
        imagePath: 'scale/winter.jpg',
        discountPercent: 10,
        startsAt: new Date(Date.now() - DAYS_BACK * 86_400_000),
        endsAt: new Date(Date.now() + DAYS_AHEAD * 86_400_000),
        createdByUserId: (
          await prisma.user.findFirstOrThrow({
            where: { clinicId: clinic.id, role: UserRole.super_admin },
          })
        ).id,
      },
    });

    const now = Date.now();
    let visitCount = 0;
    let batch: Parameters<typeof prisma.appointment.createMany>[0]['data'] = [];
    const flush = async () => {
      if (batch.length) {
        await prisma.appointment.createMany({ data: batch });
        batch = [];
      }
    };
    const appointmentIds: { id: string; status: string }[] = [];
    for (const doctor of doctorRows) {
      for (const date of days) {
        const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
        if (weekday > 4) continue;
        const hours = [9, 10, 11, 12, 13, 14, 15, 16];
        for (let v = 0; v < VISITS_PER_DOCTOR_PER_DAY; v++) {
          const hour = hours.splice(Math.floor(random() * hours.length), 1)[0];
          const startsAt = zonedTimeToUtc(date, hour * 60, clinic.timezone);
          const endsAt = new Date(startsAt.getTime() + (doctor.slotMinutes ?? 20) * 60_000);
          const patient = pick(patients);
          const price = Number(doctor.price ?? 300);
          const useOffer =
            startsAt.getTime() > Date.now() - DAYS_BACK * 86_400_000 && random() < 0.2;
          const typeDiscount = Number(patient.patientType.discountPercent);
          const offerPercent = useOffer ? 10 : 0;
          const money = priceBreakdown({
            doctorPrice: price,
            typeDiscountPercent: typeDiscount,
            offerDiscountPercent: offerPercent,
          });
          let status = 'pending';
          if (startsAt.getTime() < now) {
            const roll = random();
            status = roll < 0.85 ? 'completed' : roll < 0.95 ? 'cancelled' : 'no_show';
          } else {
            status = random() < 0.7 ? 'confirmed' : 'pending';
          }
          const id = crypto.randomUUID();
          batch.push({
            id,
            clinicId: clinic.id,
            patientId: patient.id,
            doctorId: doctor.id,
            startsAt,
            endsAt,
            status,
            complaint: 'Scale test visit',
            priceSnapshot: price,
            typeDiscountPercent: typeDiscount,
            offerId: useOffer ? offer.id : null,
            offerDiscountPercent: useOffer ? offerPercent : null,
            finalPrice: money.finalPrice,
          });
          appointmentIds.push({ id, status });
          visitCount++;
          if (batch.length >= 1000) await flush();
        }
      }
    }
    await flush();
    console.log(`visits: ${visitCount}`);

    // Ratings for about a third of the completed visits (one per visit, D-160).
    const rated = appointmentIds.filter((a) => a.status === 'completed' && random() < 0.33);
    const appointments = await prisma.appointment.findMany({
      where: { id: { in: rated.map((r) => r.id) } },
      select: { id: true, patientId: true, clinicId: true, doctorId: true },
    });
    await prisma.rating.createMany({
      data: appointments.map((a) => ({
        clinicId: a.clinicId,
        patientId: a.patientId,
        doctorId: a.doctorId,
        appointmentId: a.id,
        stars: 3 + Math.floor(random() * 3),
      })),
    });
    console.log(`ratings: ${appointments.length}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(
    `\nScale seed stopped: ${error instanceof Error ? error.message : String(error)}\n`,
  );
  process.exit(1);
});
