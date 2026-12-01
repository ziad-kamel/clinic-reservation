import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import type { AuthUser } from '../../auth/auth.types';
import { UploadTestResultDto } from '../dto/test-results.dto';
import { TEST_RESULT_MAX_BYTES } from './test-result.rules';
import { TestResultsService, type UploadedResultFile } from './test-results.service';

/** Test results for the desk (card 3.4). Staff role only. */
@ApiTags('staff-test-results')
@Roles('staff')
@Controller('staff')
export class TestResultsController {
  constructor(private readonly results: TestResultsService) {}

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
  upload(
    @CurrentUser() actor: AuthUser,
    @Body() dto: UploadTestResultDto,
    @UploadedFile() file: UploadedResultFile | undefined,
  ) {
    if (!file) {
      throw new BadRequestException('Choose a file to upload.');
    }
    return this.results.upload(actor, dto, file);
  }

  @Get('patients/:id/test-results')
  list(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.results.listForPatient(actor, id);
  }

  @Get('test-results/:id/signed-url')
  signedUrl(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.results.signedUrl(actor, id);
  }
}
