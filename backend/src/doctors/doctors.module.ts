import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from '@supabase/supabase-js';
import { AuthModule } from '../auth/auth.module';
import { AuditModule } from '../audit/audit.module';
import { DOCTOR_PHOTO_STORE, SupabaseDoctorPhotoStore } from './doctor-photo-store';
import { DoctorAvailabilityService } from './doctor-availability.service';
import {
  AdminDoctorAvailabilityController,
  DoctorScheduleController,
  DoctorTimeOffController,
} from './doctor-availability.controller';
import {
  AdminDoctorSettingsController,
  AdminDoctorsController,
  DoctorProfileController,
} from './doctors.controller';
import { DoctorsService } from './doctors.service';
import { DoctorBrowseController } from './browse/doctor-browse.controller';
import { DoctorBrowseService } from './browse/doctor-browse.service';

@Module({
  imports: [AuthModule, AuditModule],
  controllers: [
    DoctorProfileController,
    AdminDoctorsController,
    AdminDoctorSettingsController,
    AdminDoctorAvailabilityController,
    DoctorScheduleController,
    DoctorTimeOffController,
    DoctorBrowseController,
  ],
  providers: [
    DoctorsService,
    DoctorAvailabilityService,
    DoctorBrowseService,
    {
      provide: DOCTOR_PHOTO_STORE,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const url = config.get<string>('SUPABASE_URL');
        const key = config.get<string>('SUPABASE_SECRET_KEY');
        const client =
          url && key
            ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
            : null;
        return new SupabaseDoctorPhotoStore(
          client,
          config.get<string>('STORAGE_BUCKET_DOCTOR_PHOTOS') ?? 'doctor-photos',
          url ?? null,
        );
      },
    },
  ],
  exports: [DoctorBrowseService],
})
export class DoctorsModule {}
