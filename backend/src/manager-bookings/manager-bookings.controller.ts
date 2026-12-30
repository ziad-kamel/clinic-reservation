import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/auth.types';
import { PatientBookingsQueryDto } from './dto/patient-bookings-query.dto';
import { ManagerBookingsService } from './manager-bookings.service';

/** Card 4 (24 Dec): patient bookings per doctor and per specialization. Super-admin and manager, as the menu shows. */
@ApiTags('manager-bookings')
@Roles('super_admin', 'chef_admin', 'manager')
@Controller('manager')
export class ManagerBookingsController {
  constructor(private readonly bookings: ManagerBookingsService) {}

  @Get('patient-bookings')
  patientBookings(@CurrentUser() actor: AuthUser, @Query() query: PatientBookingsQueryDto) {
    return this.bookings.patientBookings(actor.clinicId, query);
  }
}
