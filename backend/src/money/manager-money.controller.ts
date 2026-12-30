import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/auth.types';
import { MoneyOutEntriesQueryDto, MoneyRangeQueryDto } from './manager-money.dto';
import { ManagerMoneyService } from './manager-money.service';

/** The manager's money pages (card 14.6). Super-admin and manager only, as the menu shows. */
@ApiTags('manager-money')
@Roles('super_admin', 'chef_admin', 'manager')
@Controller('manager/money')
export class ManagerMoneyController {
  constructor(private readonly money: ManagerMoneyService) {}

  @Get('paychecks')
  paychecks(@CurrentUser() actor: AuthUser, @Query() query: MoneyRangeQueryDto) {
    return this.money.paychecks(actor, query);
  }

  @Get('out-totals')
  totals(@CurrentUser() actor: AuthUser, @Query() query: MoneyRangeQueryDto) {
    return this.money.totals(actor, query);
  }

  @Get('out-entries')
  entries(@CurrentUser() actor: AuthUser, @Query() query: MoneyOutEntriesQueryDto) {
    return this.money.entries(actor, query);
  }
}
