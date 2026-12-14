import {
  Controller,
  Body,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiConflictResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ListStaffAppointmentsQueryDto } from './dto/staff-appointments.dto';
import { RescheduleAppointmentDto } from './dto/reschedule-appointment.dto';
import { StaffAppointmentsService } from './staff-appointments.service';

/** The staff desk's bookings (card 3.1). Staff role only. */
@ApiTags('staff-appointments')
@Roles('staff')
@Controller('staff/appointments')
export class StaffAppointmentsController {
  constructor(private readonly appointments: StaffAppointmentsService) {}

  @Get()
  list(@CurrentUser() actor: AuthUser, @Query() query: ListStaffAppointmentsQueryDto) {
    return this.appointments.list(actor, query);
  }

  @Post(':id/confirm')
  @HttpCode(HttpStatus.OK)
  @ApiConflictResponse({
    description: 'The visit has started, or the booking is no longer pending',
  })
  confirm(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.appointments.act(actor, id, 'confirm');
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiConflictResponse({ description: 'The booking is already finished or cancelled' })
  cancel(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.appointments.act(actor, id, 'cancel');
  }

  @Post(':id/reschedule')
  @HttpCode(HttpStatus.OK)
  @ApiConflictResponse({ description: 'The visit has started, or the new time is no longer free' })
  reschedule(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RescheduleAppointmentDto,
  ) {
    return this.appointments.reschedule(actor, id, dto.startsAt);
  }

  @Post(':id/no-show')
  @HttpCode(HttpStatus.OK)
  @ApiConflictResponse({
    description: 'The visit has not started yet, or the booking is not confirmed',
  })
  noShow(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.appointments.act(actor, id, 'no-show');
  }
}
