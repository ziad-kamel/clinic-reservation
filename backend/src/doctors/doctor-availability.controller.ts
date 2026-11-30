import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/auth.types';
import { CreateTimeOffDto, ReplaceScheduleDto } from './dto/doctor-availability.dto';
import { DoctorAvailabilityService } from './doctor-availability.service';

/** The doctor's weekly working hours (D-147). Doctor role only. */
@ApiTags('doctors')
@Roles('doctor')
@Controller('doctor/schedule')
export class DoctorScheduleController {
  constructor(private readonly availability: DoctorAvailabilityService) {}

  @Get()
  get(@CurrentUser() actor: AuthUser) {
    return this.availability.getSchedule(actor);
  }

  @Put()
  replace(@CurrentUser() actor: AuthUser, @Body() dto: ReplaceScheduleDto) {
    return this.availability.replaceSchedule(actor, dto);
  }
}

/** The doctor's days off and partial-day absences (D-149). Doctor role only. */
@ApiTags('doctors')
@Roles('doctor')
@Controller('doctor/time-off')
export class DoctorTimeOffController {
  constructor(private readonly availability: DoctorAvailabilityService) {}

  @Get()
  list(@CurrentUser() actor: AuthUser) {
    return this.availability.listTimeOff(actor);
  }

  @Post()
  create(@CurrentUser() actor: AuthUser, @Body() dto: CreateTimeOffDto) {
    return this.availability.createTimeOff(actor, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.availability.deleteTimeOff(actor, id);
  }
}
