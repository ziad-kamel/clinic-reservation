import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DoctorAvailabilityService } from './doctor-availability.service';
import { DoctorScheduleController, DoctorTimeOffController } from './doctor-availability.controller';
import { AdminDoctorsController, DoctorProfileController } from './doctors.controller';
import { DoctorsService } from './doctors.service';

@Module({
  imports: [AuthModule],
  controllers: [DoctorProfileController, AdminDoctorsController, DoctorScheduleController, DoctorTimeOffController],
  providers: [DoctorsService, DoctorAvailabilityService],
})
export class DoctorsModule {}
