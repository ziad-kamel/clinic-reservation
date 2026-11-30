import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DoctorAvailabilityService } from './doctor-availability.service';
import { DoctorScheduleController, DoctorTimeOffController } from './doctor-availability.controller';
import { AdminDoctorsController, DoctorProfileController } from './doctors.controller';
import { DoctorsService } from './doctors.service';
import { DoctorBrowseController } from './browse/doctor-browse.controller';
import { DoctorBrowseService } from './browse/doctor-browse.service';

@Module({
  imports: [AuthModule],
  controllers: [DoctorProfileController, AdminDoctorsController, DoctorScheduleController, DoctorTimeOffController, DoctorBrowseController],
  providers: [DoctorsService, DoctorAvailabilityService, DoctorBrowseService],
})
export class DoctorsModule {}
