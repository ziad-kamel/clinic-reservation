import { Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiConflictResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { PatientAppointmentsService } from './patient-appointments.service';

/** The signed-in patient's appointments (card 2.5). Patients only. */
@ApiTags('appointments')
@Controller('me/appointments')
export class MeAppointmentsController {
  constructor(private readonly appointments: PatientAppointmentsService) {}

  @Get()
  list(@CurrentUser() actor: AuthUser) {
    return this.appointments.listMine(actor);
  }
}

@ApiTags('appointments')
@Controller('appointments')
export class CancelAppointmentController {
  constructor(private readonly appointments: PatientAppointmentsService) {}

  @Post(':id/cancel')
  @ApiConflictResponse({ description: 'Less than 2 hours before the visit, or no longer cancellable' })
  cancel(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.appointments.cancel(actor, id);
  }
}
