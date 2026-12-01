import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/auth.types';
import { SavePrescriptionDto } from './dto/prescription.dto';
import { PrescriptionsService } from './prescriptions.service';

/** Prescriptions for the doctor (card 4.2). Doctor role only. */
@ApiTags('doctor-prescriptions')
@Roles('doctor')
@Controller('doctor')
export class PrescriptionsController {
  constructor(private readonly prescriptions: PrescriptionsService) {}

  @Get('appointments/:id/prescription')
  forVisit(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.prescriptions.forVisit(actor, id);
  }

  @Post('appointments/:id/prescription')
  create(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SavePrescriptionDto,
  ) {
    return this.prescriptions.create(actor, id, dto.lines);
  }

  @Put('prescriptions/:id')
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SavePrescriptionDto,
  ) {
    return this.prescriptions.update(actor, id, dto.lines);
  }

  @Get('patients/:id/prescriptions')
  forPatient(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.prescriptions.forPatient(actor, id);
  }
}
