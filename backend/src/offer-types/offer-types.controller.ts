import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/auth.types';
import { OfferTypeDto } from './dto/offer-type.dto';
import { OfferTypesService } from './offer-types.service';

/** The marketer's offer types (card 3). */
@ApiTags('offer-types')
@Roles('marketer')
@Controller('marketer/offer-types')
export class OfferTypesController {
  constructor(private readonly types: OfferTypesService) {}

  @Get()
  list(@CurrentUser() actor: AuthUser) {
    return this.types.list(actor);
  }

  @Post()
  create(@CurrentUser() actor: AuthUser, @Body() dto: OfferTypeDto) {
    return this.types.create(actor, dto);
  }

  @Put(':id')
  update(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: OfferTypeDto) {
    return this.types.update(actor, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.types.remove(actor, id);
  }
}
