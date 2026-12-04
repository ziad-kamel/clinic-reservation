import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/auth.types';
import { LabBookingTestsDto, StaffLabBookingDto } from './dto/lab-booking.dto';
import { LabService } from './lab.service';

/** Front-desk lab booking (card 12.2). Staff role only. Lab staff have no access here. */
@ApiTags('staff-lab')
@Roles('staff')
@Controller('staff')
export class StaffLabController {
  constructor(private readonly lab: LabService) {}

  @Get('lab-tests')
  tests(@CurrentUser() actor: AuthUser) {
    return this.lab.listTests(actor.clinicId);
  }

  @Post('lab-bookings/preview')
  preview(@CurrentUser() actor: AuthUser, @Body() dto: StaffLabBookingDto) {
    return this.lab.preview(actor.clinicId, dto.patientId, dto.testIds);
  }

  @Post('lab-bookings')
  book(@CurrentUser() actor: AuthUser, @Body() dto: StaffLabBookingDto) {
    return this.lab.book(actor, dto.patientId, dto.testIds, 'desk');
  }
}

/** The signed-in patient's lab booking on the main page (card 12.2). Patients only. */
@ApiTags('lab')
@Controller('me')
export class MeLabController {
  constructor(private readonly lab: LabService) {}

  @Get('lab-tests')
  tests(@CurrentUser() actor: AuthUser) {
    return this.lab.listTests(actor.clinicId);
  }

  @Post('lab-bookings/preview')
  preview(@CurrentUser() actor: AuthUser, @Body() dto: LabBookingTestsDto) {
    return this.lab.previewForPatient(actor, dto.testIds);
  }

  @Post('lab-bookings')
  book(@CurrentUser() actor: AuthUser, @Body() dto: LabBookingTestsDto) {
    return this.lab.bookForPatient(actor, dto.testIds);
  }
}
