import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/auth.types';
import { DoctorDayQueryDto } from './dto/doctor-workspace.dto';
import { DoctorWorkspaceService } from './doctor-workspace.service';

/** The doctor's workspace (card 4.1). Doctor role only. */
@ApiTags('doctor-workspace')
@Roles('doctor')
@Controller('doctor')
export class DoctorWorkspaceController {
  constructor(private readonly workspace: DoctorWorkspaceService) {}

  @Get('appointments')
  appointments(@CurrentUser() actor: AuthUser, @Query() query: DoctorDayQueryDto) {
    return this.workspace.appointments(actor, query.date);
  }

  @Post('appointments/:id/complete')
  @HttpCode(HttpStatus.OK)
  complete(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.workspace.completeVisit(actor, id);
  }

  @Get('patients/:id')
  patient(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.workspace.patient(actor, id);
  }

  @Get('patients/:id/test-results')
  testResults(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.workspace.patientTestResults(actor, id);
  }

  @Get('test-results/:id/signed-url')
  signedUrl(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.workspace.testResultSignedUrl(actor, id);
  }
}
