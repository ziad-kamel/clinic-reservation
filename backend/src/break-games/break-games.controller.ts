import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/auth.types';
import { SetBreakGamesDto } from './dto/set-break-games.dto';
import { BreakGamesService } from './break-games.service';

/** Break games on or off (D-377). Staff read them for the break page. Only the chef-admin changes them. */
@ApiTags('break-games')
@Controller()
export class BreakGamesController {
  constructor(private readonly games: BreakGamesService) {}

  @Get('break/games')
  @Roles('staff', 'chef_admin')
  async get(@CurrentUser() actor: AuthUser) {
    return { disabled: await this.games.getDisabled(actor.clinicId) };
  }

  @Put('admin/break-games')
  @Roles('chef_admin')
  set(@CurrentUser() actor: AuthUser, @Body() dto: SetBreakGamesDto) {
    return this.games.setDisabled(actor, dto.disabled);
  }
}
