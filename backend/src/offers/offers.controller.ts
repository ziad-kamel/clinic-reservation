import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConflictResponse, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/auth.types';
import { OfferFieldsDto } from './dto/offer.dto';
import { OFFER_IMAGE_MAX_BYTES } from './offer.rules';
import { OffersService, type UploadedOfferImage } from './offers.service';

const IMAGE_BODY = {
  schema: {
    type: 'object',
    properties: {
      titleAr: { type: 'string' },
      titleEn: { type: 'string' },
      descriptionAr: { type: 'string' },
      descriptionEn: { type: 'string' },
      discountPercent: { type: 'string', example: '20' },
      startsAt: { type: 'string', format: 'date-time' },
      endsAt: { type: 'string', format: 'date-time' },
      image: { type: 'string', format: 'binary', description: 'JPEG, PNG or WebP, 2 MB at most' },
    },
  },
};

/** The marketer's offers (card 6.1). Marketer and super admin (D-186, D-365). */
@ApiTags('marketer-offers')
@Roles('marketer', 'super_admin', 'chef_admin')
@Controller('marketer/offers')
export class OffersController {
  constructor(private readonly offers: OffersService) {}

  /** The lab tests a lab offer can cover (card 12.13). */
  @Get('lab-tests')
  labTests(@CurrentUser() actor: AuthUser) {
    return this.offers.labTestOptions(actor);
  }

  @Get()
  list(@CurrentUser() actor: AuthUser) {
    return this.offers.list(actor);
  }

  @Post()
  @UseInterceptors(
    FileInterceptor('image', { limits: { fileSize: OFFER_IMAGE_MAX_BYTES, files: 1 } }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody(IMAGE_BODY)
  create(
    @CurrentUser() actor: AuthUser,
    @Body() dto: OfferFieldsDto,
    @UploadedFile() image: UploadedOfferImage | undefined,
  ) {
    return this.offers.create(actor, dto, image);
  }

  @Put(':id')
  @UseInterceptors(
    FileInterceptor('image', { limits: { fileSize: OFFER_IMAGE_MAX_BYTES, files: 1 } }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody(IMAGE_BODY)
  @ApiConflictResponse({ description: 'The offer has started or is removed' })
  update(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: OfferFieldsDto,
    @UploadedFile() image: UploadedOfferImage | undefined,
  ) {
    return this.offers.update(actor, id, dto, image);
  }

  /** Runs an ended offer again with new dates (D-370). Same fields as the edit. */
  @Put(':id/relaunch')
  @UseInterceptors(
    FileInterceptor('image', { limits: { fileSize: OFFER_IMAGE_MAX_BYTES, files: 1 } }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody(IMAGE_BODY)
  @ApiConflictResponse({ description: 'The offer has not ended, or is removed' })
  relaunch(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: OfferFieldsDto,
    @UploadedFile() image: UploadedOfferImage | undefined,
  ) {
    return this.offers.relaunch(actor, id, dto, image);
  }

  @Post(':id/end')
  @ApiConflictResponse({ description: 'The offer is not running now' })
  end(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.offers.end(actor, id);
  }

  @Delete(':id')
  @ApiConflictResponse({ description: 'The offer is already removed' })
  remove(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.offers.remove(actor, id);
  }
}
