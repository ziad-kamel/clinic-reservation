import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { ActiveOffersQueryDto } from './dto/active-offers.dto';
import { OffersService } from './offers.service';

/** Offers the public can see (card 6.2, FR-O3). Open without login, like the doctor list (D-155). */
@ApiTags('offers')
@Public()
@Controller('offers')
export class PublicOffersController {
  constructor(private readonly offers: OffersService) {}

  @Get('active')
  active(@Query() query: ActiveOffersQueryDto) {
    return this.offers.listActive(query.clinicId);
  }
}
