import { Module } from '@nestjs/common';
import { StaffAppointmentsController } from './staff-appointments.controller';
import { StaffAppointmentsService } from './staff-appointments.service';

/** Staff desk features (Phase 3). Every route is restricted to the staff role. */
@Module({
  controllers: [StaffAppointmentsController],
  providers: [StaffAppointmentsService],
})
export class StaffModule {}
