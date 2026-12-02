import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AppointmentsController } from './appointments.controller';
import { CancelAppointmentController, MeAppointmentsController } from './patient-appointments.controller';
import { PatientAppointmentsService } from './patient-appointments.service';
import { AppointmentsService } from './appointments.service';

@Module({
  imports: [AuthModule],
  controllers: [AppointmentsController, MeAppointmentsController, CancelAppointmentController],
  providers: [AppointmentsService, PatientAppointmentsService],
  exports: [AppointmentsService],
})
export class AppointmentsModule {}
