import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/auth.types';
import { SearchPatientsQueryDto, SetPatientTypeDto } from './dto/staff-patients.dto';
import { StaffPatientsService } from './staff-patients.service';

/** Patient search, patient detail and patient types for the desk (card 3.2). Staff role only. */
@ApiTags('staff-patients')
@Roles('staff')
@Controller('staff')
export class StaffPatientsController {
  constructor(private readonly patients: StaffPatientsService) {}

  @Get('patients')
  search(@CurrentUser() actor: AuthUser, @Query() query: SearchPatientsQueryDto) {
    return this.patients.search(actor, query.q.trim());
  }

  @Get('patients/:id')
  findOne(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.patients.findOne(actor, id);
  }

  @Get('patients/:id/appointments')
  appointments(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.patients.appointments(actor, id);
  }

  @Get('patient-types')
  patientTypes(@CurrentUser() actor: AuthUser) {
    return this.patients.patientTypes(actor);
  }

  @Put('patients/:id/type')
  setType(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetPatientTypeDto,
  ) {
    return this.patients.setType(actor, id, dto.patientTypeId, dto.organizationName);
  }

  @Post('patients/:id/temporary-password')
  @HttpCode(HttpStatus.OK)
  temporaryPassword(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.patients.temporaryPassword(actor, id);
  }
}
