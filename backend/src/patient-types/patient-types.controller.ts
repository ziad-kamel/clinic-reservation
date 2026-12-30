import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/auth.types';
import { CreatePatientTypeDto, UpdatePatientTypeDto } from './dto/patient-type.dto';
import { PatientTypesService } from './patient-types.service';

/** Patient types and their discounts. Super-admin and manager only (FR-A2). */
@ApiTags('patient-types')
@Roles('super_admin', 'chef_admin', 'manager')
@Controller('admin/patient-types')
export class PatientTypesController {
  constructor(private readonly patientTypes: PatientTypesService) {}

  @Get()
  list(@CurrentUser() actor: AuthUser) {
    return this.patientTypes.list(actor);
  }

  @Post()
  create(@CurrentUser() actor: AuthUser, @Body() dto: CreatePatientTypeDto) {
    return this.patientTypes.create(actor, dto);
  }

  @Put(':id')
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePatientTypeDto,
  ) {
    return this.patientTypes.update(actor, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.patientTypes.remove(actor, id);
  }
}
