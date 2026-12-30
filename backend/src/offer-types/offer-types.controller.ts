import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiConflictResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/auth.types';
import { OfferTypeFieldsDto } from './dto/offer-type.dto';
import { OfferTypesService } from './offer-types.service';

/** The offer types the marketer offers pick from (card 3). Marketer and super admin (D-365). */
@ApiTags('marketer-offer-types')
@Roles('marketer', 'super_admin', 'chef_admin')
@Controller('marketer/offer-types')
export class OfferTypesController {
  constructor(private readonly offerTypes: OfferTypesService) {}

  @Get()
  list(@CurrentUser() actor: AuthUser) {
    return this.offerTypes.list(actor);
  }

  @Post()
  create(@CurrentUser() actor: AuthUser, @Body() dto: OfferTypeFieldsDto) {
    return this.offerTypes.create(actor, dto);
  }

  @Put(':id')
  @ApiConflictResponse({ description: 'The type has offers and cannot change kind' })
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: OfferTypeFieldsDto,
  ) {
    return this.offerTypes.update(actor, id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.offerTypes.remove(actor, id);
  }
}
