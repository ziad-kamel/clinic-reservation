import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from '@supabase/supabase-js';
import { AuthModule } from '../auth/auth.module';
import { AppointmentsModule } from '../appointments/appointments.module';
import { StaffAppointmentsController } from './staff-appointments.controller';
import { StaffHomeController } from './staff-home.controller';
import { StaffHomeService } from './staff-home.service';
import { StaffBookingController } from './staff-booking.controller';
import { StaffBookingService } from './staff-booking.service';
import { StaffPaymentsController } from './staff-payments.controller';
import { StaffPaymentsService } from './staff-payments.service';
import { StaffAppointmentsService } from './staff-appointments.service';
import { StaffPatientsController } from './staff-patients.controller';
import { StaffPatientsService } from './staff-patients.service';
import { TestResultsController } from './test-results/test-results.controller';
import { TestResultsService } from './test-results/test-results.service';
import { SupabaseTestResultStore, TEST_RESULT_STORE } from './test-results/test-result-store';

/** Staff desk features (Phase 3). Every route is restricted to the staff role. */
@Module({
  imports: [AuthModule, AppointmentsModule],
  controllers: [StaffAppointmentsController, StaffPatientsController, StaffHomeController, StaffBookingController, StaffPaymentsController, TestResultsController],
  exports: [TestResultsService],
  providers: [
    StaffAppointmentsService,
    StaffHomeService,
    StaffBookingService,
    StaffPaymentsService,
    StaffPatientsService,
    TestResultsService,
    {
      provide: TEST_RESULT_STORE,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const url = config.get<string>('SUPABASE_URL');
        const key = config.get<string>('SUPABASE_SECRET_KEY');
        const client =
          url && key
            ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
            : null;
        return new SupabaseTestResultStore(
          client,
          config.get<string>('STORAGE_BUCKET_TEST_RESULTS') ?? 'test-results',
        );
      },
    },
  ],
})
export class StaffModule {}
