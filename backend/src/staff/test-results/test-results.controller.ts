import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../auth/decorators/current-user.decorator';
import { Roles } from '../../auth/decorators/roles.decorator';
import type { AuthUser } from '../../auth/auth.types';
import { TestResultsService } from './test-results.service';

/**
 * Test results for the desk (card 3.4). Staff role only. Staff can view results (D-216); upload is doctor-only
 * (card 11.4, DoctorWorkspaceController).
 */
@ApiTags('staff-test-results')
@Roles('staff')
@Controller('staff')
export class TestResultsController {
  constructor(private readonly results: TestResultsService) {}

  @Get('patients/:id/test-results')
  list(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.results.listForPatient(actor, id);
  }

  @Get('test-results/:id/signed-url')
  signedUrl(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.results.signedUrl(actor, id);
  }
}
