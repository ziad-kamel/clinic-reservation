import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/auth.types';
import { StaffHomeService } from './staff-home.service';

/** Today's figures for the staff home page (card 10.6). Staff role only. */
@ApiTags('staff-home')
@Roles('staff')
@Controller('staff/home')
export class StaffHomeController {
  constructor(private readonly home: StaffHomeService) {}

  @Get('today')
  today(@CurrentUser() actor: AuthUser) {
    return this.home.today(actor);
  }
}
