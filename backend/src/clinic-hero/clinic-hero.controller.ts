import {
  Body,
  Controller,
  Delete,
  Get,
  Put,
  Query,
  UploadedFile,
  UseInterceptors,
  ParseUUIDPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/auth.types';
import { OFFER_IMAGE_MAX_BYTES } from '../offers/offer.rules';
import { HeroTextDto } from './clinic-hero-text.dto';
import { ClinicHeroService, type UploadedHeroImage } from './clinic-hero.service';

/** The patient home picture (card 1). Reading is open, like the doctor list. Only the manager and the super admin upload. */
@ApiTags('clinic-hero')
@Controller()
export class ClinicHeroController {
  constructor(private readonly hero: ClinicHeroService) {}

  @Public()
  @Get('clinic/hero')
  get(@Query('clinicId', ParseUUIDPipe) clinicId: string) {
    return this.hero.picture(clinicId);
  }

  @Roles('super_admin', 'chef_admin', 'manager')
  @Put('manager/clinic/hero')
  @UseInterceptors(
    FileInterceptor('image', { limits: { fileSize: OFFER_IMAGE_MAX_BYTES, files: 1 } }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        image: { type: 'string', format: 'binary', description: 'JPEG, PNG or WebP, 2 MB at most' },
      },
    },
  })
  upload(@CurrentUser() actor: AuthUser, @UploadedFile() image: UploadedHeroImage | undefined) {
    return this.hero.upload(actor, image);
  }

  /** Removes the picture. The patient home shows the gradient again. */
  @Public()
  @Get('clinic/hero-text')
  getText(@Query('clinicId', ParseUUIDPipe) clinicId: string) {
    return this.hero.text(clinicId);
  }

  /** The hero text and colour (D-356, D-357). Empty values keep the built-in text and colour. */
  @Roles('super_admin', 'chef_admin', 'manager')
  @Put('manager/clinic/hero-text')
  updateText(@CurrentUser() actor: AuthUser, @Body() body: HeroTextDto) {
    return this.hero.updateText(actor, body);
  }

  @Roles('super_admin', 'chef_admin', 'manager')
  @Delete('manager/clinic/hero')
  remove(@CurrentUser() actor: AuthUser) {
    return this.hero.remove(actor);
  }
}
