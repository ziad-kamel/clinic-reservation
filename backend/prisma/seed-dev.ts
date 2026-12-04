// Dev demo data for one-shot testing: doctors with hours, prices and consultations, patients who are new (still on
// the phone-number password) and returning, visits across several days with booked times, queue numbers and payments,
// an active offer, patient-type discounts, a few ratings, and staff, manager and marketer accounts.
// For testing on a dev database only. Never run it on production.
//
// Run with: DEV_SEED_CONFIRM=yes npm run db:seed:dev -w @clinic/backend
// Run npm run db:seed first (clinic, specialties, patient types). It stops if the demo data is already there,
// or if NODE_ENV is production.
//
// Test logins (all dev accounts use the password below):
//   staff:    staff@dev.clinic.local   manager: manager@dev.clinic.local   marketer: marketer@dev.clinic.local
//   doctors:  doctor1@dev.clinic.local (bookable, consultations)  doctor2 (bookable)  doctor3 (no consultations)
//             doctor4 (not taking bookings)
//   patients: returning, phone +201010000021 ... (password below); new, phone 0101000xxxx (password = the phone number,
//             must change it at first sign-in)
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient, UserRole } from '../src/generated/prisma/client';
import { hashPassword } from '../src/auth/password';
import { priceBreakdown } from '../src/appointments/pricing';
import { zonedTimeToUtc } from '../src/doctors/timezone';

const DEV_PASSWORD = 'DevTest2026!';
const DAYS_BACK = 14;
const DAYS_AHEAD = 7;
const PATIENTS = 40;

const DOCTORS = [
  { n: 1, name: 'Dr. Ahmed Hassan', price: 300, consultation: 150, slot: 30, specialty: 0 },
  { n: 2, name: 'Dr. Mona Ibrahim', price: 250, consultation: 120, slot: 30, specialty: 1 },
  { n: 3, name: 'Dr. Omar Saad', price: 200, consultation: null, slot: 20, specialty: 2 },
  { n: 4, name: 'Dr. Salma Zaki', price: null, consultation: null, slot: null, specialty: 3 },
] as const;

/** Mobile in the stored form, +201XXXXXXXXX. */
const storedPhone = (i: number) => `+20101000${String(i).padStart(4, '0')}`;
/** The same number as a patient writes it, 01XXXXXXXXX: the first password of a new patient (D-212). */
const localPhone = (stored: string) => `0${stored.slice(3)}`;

/** Clinic-local dates: today plus or minus a few days. */
function dayList(): string[] {
  const today = Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate());
  const out: string[] = [];
  for (let d = -DAYS_BACK; d <= DAYS_AHEAD; d++) {
    out.push(new Date(today + d * 86_400_000).toISOString().slice(0, 10));
  }
  return out;
}

async function main(): Promise<void> {
  if (process.env.DEV_SEED_CONFIRM !== 'yes') {
    throw new Error('Set DEV_SEED_CONFIRM=yes to run the dev demo seed (it writes a few hundred rows).');
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('The dev demo seed does not run in production.');
  }
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL ?? '' });
  const prisma = new PrismaClient({ adapter });
  try {
    const clinic = await prisma.clinic.findFirst({ orderBy: { createdAt: 'asc' } });
    if (!clinic) throw new Error('No clinic yet. Run npm run db:seed first.');
    if (await prisma.user.findFirst({ where: { clinicId: clinic.id, email: 'doctor1@dev.clinic.local' } })) {
      console.log('The dev demo data is already here. Nothing to do.');
      return;
    }
    const specialties = await prisma.specialty.findMany({ where: { clinicId: clinic.id }, orderBy: { createdAt: 'asc' } });
    const types = await prisma.patientType.findMany({ where: { clinicId: clinic.id } });
    if (specialties.length === 0 || types.length === 0) throw new Error('Run npm run db:seed first.');
    const typeByCode = new Map(types.map((t) => [t.code, t]));
    const normal = typeByCode.get('normal');
    if (!normal) throw new Error('The normal patient type is missing. Run npm run db:seed first.');
    // Dev only: give two patient types a discount, so the discount shows on bookings and receipts.
    await prisma.patientType.update({ where: { id: typeByCode.get('subscribed')?.id ?? normal.id }, data: { discountPercent: 10 } });
    await prisma.patientType.update({ where: { id: typeByCode.get('company')?.id ?? normal.id }, data: { discountPercent: 15 } });
    const typeRows = await prisma.patientType.findMany({ where: { clinicId: clinic.id } });

    const devHash = await hashPassword(DEV_PASSWORD);
    const superAdmin = await prisma.user.findFirstOrThrow({ where: { clinicId: clinic.id, role: UserRole.super_admin } });

    // Staff, manager and marketer accounts.
    for (const [email, fullName, role] of [
      ['staff@dev.clinic.local', 'Dev Front Desk', UserRole.staff],
      ['manager@dev.clinic.local', 'Dev Manager', UserRole.manager],
      ['marketer@dev.clinic.local', 'Dev Marketer', UserRole.marketer],
    ] as const) {
      await prisma.user.create({ data: { clinicId: clinic.id, email, fullName, role, passwordHash: devHash } });
    }

    // Doctors: a user, a doctor row, weekday hours (Sunday to Thursday, 09:00 to 17:00), price and slot length.
    const doctors: { id: string; price: number | null; consultation: number | null; slot: number | null }[] = [];
    for (const d of DOCTORS) {
      const user = await prisma.user.create({
        data: {
          clinicId: clinic.id,
          email: `doctor${d.n}@dev.clinic.local`,
          fullName: d.name,
          role: UserRole.doctor,
          passwordHash: devHash,
        },
      });
      const doctor = await prisma.doctor.create({
        data: {
          clinicId: clinic.id,
          userId: user.id,
          specialtyId: specialties[d.specialty % specialties.length].id,
          price: d.price,
          consultationPrice: d.consultation,
          slotMinutes: d.slot,
        },
      });
      if (d.slot) {
        await prisma.doctorSchedule.createMany({
          data: [0, 1, 2, 3, 4].map((weekday) => ({
            clinicId: clinic.id,
            doctorId: doctor.id,
            weekday,
            startMinute: 9 * 60,
            endMinute: 17 * 60,
          })),
        });
      }
      doctors.push({ id: doctor.id, price: d.price, consultation: d.consultation, slot: d.slot });
    }
    // Doctor 1 has a day off next week, so the calendar shows a day with no free times.
    const days = dayList();
    const offDay = days[days.length - 3];
    await prisma.doctorTimeOff.create({
      data: {
        clinicId: clinic.id,
        doctorId: doctors[0].id,
        startsAt: zonedTimeToUtc(offDay, 0, clinic.timezone),
        endsAt: zonedTimeToUtc(offDay, 1440, clinic.timezone),
        allDay: true,
        reason: 'Dev demo day off',
      },
    });

    // Patients: 20 new (phone-number password, must change it) and 20 returning (dev password).
    const patientRows = [];
    for (let i = 1; i <= PATIENTS; i++) {
      const phone = storedPhone(i);
      const isNew = i <= PATIENTS / 2;
      patientRows.push({
        clinicId: clinic.id,
        patientTypeId: typeRows[i % typeRows.length].id,
        phone,
        fullName: `Dev Patient ${i}${isNew ? ' (new)' : ''}`,
        consentWhatsapp: i % 2 === 0,
        passwordHash: await hashPassword(isNew ? localPhone(phone) : DEV_PASSWORD),
        mustChangePassword: isNew,
      });
    }
    await prisma.patient.createMany({ data: patientRows });
    const patients = await prisma.patient.findMany({
      where: { clinicId: clinic.id, phone: { in: patientRows.map((p) => p.phone) } },
      select: { id: true, patientType: { select: { discountPercent: true } } },
    });

    // An active clinic-wide offer for a week, 10 percent off every booking made now.
    const offer = await prisma.offer.create({
      data: {
        clinicId: clinic.id,
        titleAr: 'عرض تجريبي',
        titleEn: 'Dev demo offer',
        descriptionAr: 'خصم 10% على كل الحجوزات',
        descriptionEn: '10% off every booking',
        imagePath: 'dev/demo-offer.jpg',
        discountPercent: 10,
        startsAt: new Date(Date.now() - 86_400_000),
        endsAt: new Date(Date.now() + 7 * 86_400_000),
        createdByUserId: superAdmin.id,
      },
    });

    // Visits: a few per working day for doctors 1 to 3. Past ones are completed, cancelled or missed. Future ones
    // are booked. Some are consultations, some carry the offer, some are paid (some with change due), some are rated.
    const now = Date.now();
    const queueNext = new Map<string, number>();
    const visits: Prisma.AppointmentCreateManyInput[] = [];
    const paymentPlan: { index: number; amountPaid: number; changeGiven: number }[] = [];
    const ratingPlan: { index: number; stars: number }[] = [];
    let patientCursor = 0;
    let index = 0;
    for (const [docIndex, doctor] of doctors.slice(0, 3).entries()) {
      for (const [dayIndex, date] of days.entries()) {
        const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
        if (weekday > 4 || date === offDay && docIndex === 0) continue;
        const hours = [9, 10, 11, 12, 13, 14, 15, 16].filter((h) => (h + docIndex + dayIndex) % 3 !== 0).slice(0, 5);
        for (const hour of hours) {
          index++;
          const patient = patients[patientCursor % patients.length];
          patientCursor++;
          const isConsult = doctor.consultation !== null && (hour + dayIndex) % 4 === 0;
          const price = isConsult ? Number(doctor.consultation) : Number(doctor.price);
          const startsAt = zonedTimeToUtc(date, hour * 60, clinic.timezone);
          const endsAt = new Date(startsAt.getTime() + (doctor.slot ?? 30) * 60_000);
          const past = startsAt.getTime() < now;
          const useOffer = startsAt.getTime() >= now - 86_400_000 && index % 3 === 0;
          const typeDiscount = Number(patient.patientType.discountPercent);
          const money = priceBreakdown({
            doctorPrice: price,
            typeDiscountPercent: typeDiscount,
            offerDiscountPercent: useOffer ? 10 : 0,
          });
          let status: string;
          if (past) status = index % 10 === 0 ? 'cancelled' : index % 10 === 1 ? 'no_show' : 'completed';
          else status = index % 3 === 0 ? 'pending' : 'confirmed';
          const id = crypto.randomUUID();
          const queueKey = `${doctor.id}|${date}`;
          const queueNumber = (queueNext.get(queueKey) ?? 0) + 1;
          queueNext.set(queueKey, queueNumber);
          visits.push({
            id,
            clinicId: clinic.id,
            patientId: patient.id,
            doctorId: doctor.id,
            startsAt,
            endsAt,
            status,
            kind: isConsult ? 'consultation' : 'appointment',
            complaint: isConsult ? '' : 'Dev demo visit',
            priceSnapshot: price,
            typeDiscountPercent: typeDiscount,
            offerId: useOffer ? offer.id : null,
            offerDiscountPercent: useOffer ? 10 : null,
            finalPrice: money.finalPrice,
            queueDate: new Date(`${date}T00:00:00.000Z`),
            queueNumber,
          });
          const paidHere = (status === 'completed' || status === 'confirmed') && index % 2 === 0;
          if (paidHere) {
            // Every 4th payment gives change back (50 EGP over the price), the rest pay exactly.
            const change = index % 4 === 0 ? 50 : 0;
            paymentPlan.push({ index: visits.length - 1, amountPaid: money.finalPrice + change, changeGiven: change });
          }
          if (status === 'completed' && index % 3 === 1) {
            ratingPlan.push({ index: visits.length - 1, stars: 3 + (index % 3) });
          }
        }
      }
    }
    await prisma.appointment.createMany({ data: visits });
    console.log(`visits: ${visits.length}`);

    // Payments: the amount is the final price, plus change where planned. A payment is one per visit.
    await prisma.payment.createMany({
      data: paymentPlan.map((p) => ({
        clinicId: clinic.id,
        appointmentId: visits[p.index].id as string,
        amountPaid: p.amountPaid,
        changeGiven: p.changeGiven,
        recordedByUserId: superAdmin.id,
      })),
    });
    console.log(`payments: ${paymentPlan.length}`);

    await prisma.rating.createMany({
      data: ratingPlan.map((r) => ({
        clinicId: clinic.id,
        patientId: visits[r.index].patientId as string,
        doctorId: visits[r.index].doctorId as string,
        appointmentId: visits[r.index].id as string,
        stars: r.stars,
      })),
    });
    console.log(`ratings: ${ratingPlan.length}`);
    console.log(
      `Dev demo data ready. Password for every dev account: ${DEV_PASSWORD}. Staff: staff@dev.clinic.local. Doctor: doctor1@dev.clinic.local.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(`\nDev demo seed stopped: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
});
