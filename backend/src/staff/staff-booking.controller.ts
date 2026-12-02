import { Body, Controller, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/auth.types';
import { CreatePatientDto, StaffBookAppointmentDto } from './dto/staff-booking.dto';
import { StaffBookingService } from './staff-booking.service';

/** Front-desk booking and adding patients (card 10.7). Staff role only. */
@ApiTags('staff-booking')
@Roles('staff')
@Controller('staff')
export class StaffBookingController {
  constructor(private readonly booking: StaffBookingService) {}

  @Post('patients')
  createPatient(@CurrentUser() actor: AuthUser, @Body() dto: CreatePatientDto) {
    return this.booking.createPatient(actor, dto);
  }

  @Post('bookings')
  book(@CurrentUser() actor: AuthUser, @Body() dto: StaffBookAppointmentDto) {
    return this.booking.book(actor, dto);
  }
}
