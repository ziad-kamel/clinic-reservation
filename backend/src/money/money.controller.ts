import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiConflictResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ConfirmDoctorPaycheckDto, RecordMoneyOutDto } from './money.dto';
import { MoneyService } from './money.service';

/** Money out at the front desk and doctor paycheck confirmation (card 14.3). Staff role only. */
@ApiTags('money')
@Roles('staff')
@Controller('money')
export class MoneyController {
  constructor(private readonly money: MoneyService) {}

  @Post('out')
  @HttpCode(HttpStatus.CREATED)
  recordMoneyOut(@CurrentUser() actor: AuthUser, @Body() dto: RecordMoneyOutDto) {
    return this.money.recordMoneyOut(actor, dto);
  }

  @Post('doctor-paychecks/confirm')
  @HttpCode(HttpStatus.CREATED)
  @ApiConflictResponse({ description: 'The paycheck is already saved for that day' })
  confirmDoctorPaycheck(@CurrentUser() actor: AuthUser, @Body() dto: ConfirmDoctorPaycheckDto) {
    return this.money.confirmDoctorPaycheck(actor, dto);
  }
}
