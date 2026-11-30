import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminDoctorsController, DoctorProfileController } from './doctors.controller';
import { DoctorsService } from './doctors.service';

@Module({
  imports: [AuthModule],
  controllers: [DoctorProfileController, AdminDoctorsController],
  providers: [DoctorsService],
})
export class DoctorsModule {}
