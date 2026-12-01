import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { StaffAppointmentsController } from './staff-appointments.controller';
import { StaffAppointmentsService } from './staff-appointments.service';
import { StaffPatientsController } from './staff-patients.controller';
import { StaffPatientsService } from './staff-patients.service';

/** Staff desk features (Phase 3). Every route is restricted to the staff role. */
@Module({
  imports: [AuthModule],
  controllers: [StaffAppointmentsController, StaffPatientsController],
  providers: [StaffAppointmentsService, StaffPatientsService],
})
export class StaffModule {}
