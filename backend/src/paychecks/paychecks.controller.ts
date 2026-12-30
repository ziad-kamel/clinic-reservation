import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/auth.types';
import { DoctorPaychecksQueryDto } from './dto-paychecks.dto';
import { PaychecksService } from './paychecks.service';

/** Doctor paychecks for a clinic day (card 14.2). Staff confirm them; managers see them too (card 14.6). Doctors never do. */
@ApiTags('money')
@Roles('staff', 'manager', 'super_admin', 'chef_admin')
@Controller('money')
export class PaychecksController {
  constructor(private readonly paychecks: PaychecksService) {}

  @Get('doctor-paychecks')
  forDay(@CurrentUser() actor: AuthUser, @Query() query: DoctorPaychecksQueryDto) {
    return this.paychecks.forDay(actor.clinicId, query.date);
  }
}
