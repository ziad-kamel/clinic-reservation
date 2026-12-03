import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/auth.types';
import { UploadTestResultDto } from '../staff/dto/test-results.dto';
import { TEST_RESULT_MAX_BYTES } from '../staff/test-results/test-result.rules';
import {
  TestResultsService,
  type UploadedResultFile,
} from '../staff/test-results/test-results.service';
import { DoctorDayQueryDto } from './dto/doctor-workspace.dto';
import { DoctorWorkspaceService } from './doctor-workspace.service';

/** The doctor's workspace (card 4.1). Doctor role only. */
@ApiTags('doctor-workspace')
@Roles('doctor')
@Controller('doctor')
export class DoctorWorkspaceController {
  constructor(
    private readonly workspace: DoctorWorkspaceService,
    private readonly results: TestResultsService,
  ) {}

  @Get('appointments')
  appointments(@CurrentUser() actor: AuthUser, @Query() query: DoctorDayQueryDto) {
    return this.workspace.appointments(actor, query.date);
  }

  @Post('appointments/:id/complete')
  @HttpCode(HttpStatus.OK)
  complete(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.workspace.completeVisit(actor, id);
  }

  @Post('appointments/:id/undo-complete')
  @HttpCode(HttpStatus.OK)
  undoComplete(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.workspace.undoComplete(actor, id);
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

  /**
   * Doctors upload test results (card 11.4, D-224), a temporary measure until a lab role exists. Staff cannot
   * upload (D-216). The upload itself, its checks and its audit entry are the same as before.
   */
  @Post('test-results')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: TEST_RESULT_MAX_BYTES, files: 1 } }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['patientId', 'file'],
      properties: {
        patientId: { type: 'string', format: 'uuid' },
        appointmentId: { type: 'string', format: 'uuid' },
        file: { type: 'string', format: 'binary', description: 'PDF, JPEG or PNG, 10 MB at most' },
      },
    },
  })
  uploadTestResult(
    @CurrentUser() actor: AuthUser,
    @Body() dto: UploadTestResultDto,
    @UploadedFile() file: UploadedResultFile | undefined,
  ) {
    if (!file) {
      throw new BadRequestException('Choose a file to upload.');
    }
    return this.results.upload(actor, dto, file);
  }
}
