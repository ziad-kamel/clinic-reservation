import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { AccountsModule } from './accounts/accounts.module';
import { AppointmentsModule } from './appointments/appointments.module';
import { DoctorsModule } from './doctors/doctors.module';
import { DoctorWorkspaceModule } from './doctor-workspace/doctor-workspace.module';
import { MedicalHistoryModule } from './medical-history/medical-history.module';
import { OffersModule } from './offers/offers.module';
import { OfferTypesModule } from './offer-types/offer-types.module';
import { OfferBookingsModule } from './offer-bookings/offer-bookings.module';
import { BreakGamesModule } from './break-games/break-games.module';
import { ClinicHeroModule } from './clinic-hero/clinic-hero.module';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { validateEnv } from './config/env.validation';
import { HealthModule } from './health/health.module';
import { LabModule } from './lab/lab.module';
import { ManagerBookingsModule } from './manager-bookings/manager-bookings.module';
import { PatientTypesModule } from './patient-types/patient-types.module';
import { PrescriptionsModule } from './prescriptions/prescriptions.module';
import { RatingsModule } from './ratings/ratings.module';
import { MoneyModule } from './money/money.module';
import { PaychecksModule } from './paychecks/paychecks.module';
import { ReportsModule } from './reports/reports.module';
import { PrismaModule } from './prisma/prisma.module';
import { SpecialtiesModule } from './specialties/specialties.module';
import { StaffModule } from './staff/staff.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      envFilePath: ['.env'],
      validate: validateEnv,
    }),
    // Routes opt in with ThrottlerGuard (card 9.1). The default limit applies only to those routes.
    ThrottlerModule.forRoot({ throttlers: [{ name: 'default', ttl: 60_000, limit: 10 }] }),
    PrismaModule,
    HealthModule,
    AuthModule,
    AuditModule,
    AccountsModule,
    SpecialtiesModule,
    PatientTypesModule,
    DoctorsModule,
    MedicalHistoryModule,
    AppointmentsModule,
    StaffModule,
    PrescriptionsModule,
    DoctorWorkspaceModule,
    RatingsModule,
    OffersModule,
    OfferTypesModule,
    OfferBookingsModule,
    ClinicHeroModule,
    BreakGamesModule,
    LabModule,
    ReportsModule,
    ManagerBookingsModule,
    PaychecksModule,
    MoneyModule,
  ],
})
export class AppModule {}
