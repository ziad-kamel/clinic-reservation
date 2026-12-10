import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/auth.types';
import { DoctorOwnPaychecksQueryDto } from './doctor-paychecks.dto';
import { PaychecksService } from './paychecks.service';

/** A doctor's own past paychecks (card 14.5). Doctor role only; a doctor never sees another doctor's pay. */
@ApiTags('doctor-paychecks')
@Roles('doctor')
@Controller('doctor')
export class DoctorPaychecksController {
  constructor(private readonly paychecks: PaychecksService) {}

  @Get('paychecks')
  mine(@CurrentUser() actor: AuthUser, @Query() query: DoctorOwnPaychecksQueryDto) {
    return this.paychecks.listForDoctor(actor, query.page ?? 1, query.pageSize ?? 20);
  }
}
