import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBadRequestResponse, ApiConflictResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { CreateRatingDto } from './dto/create-rating.dto';
import { RatingsService } from './ratings.service';

/** Patient ratings (card 5.1, D-228). Patients only; the service checks the subject type. */
@ApiTags('ratings')
@Controller()
export class RatingsController {
  constructor(private readonly ratings: RatingsService) {}

  @Get('me/pending-ratings')
  pending(@CurrentUser() actor: AuthUser) {
    return this.ratings.pending(actor);
  }

  @Post('ratings')
  @ApiBadRequestResponse({ description: 'Send exactly one of appointmentId or doctorId' })
  @ApiConflictResponse({
    description:
      'The visit is not completed, or it was already rated, or the doctor was already rated',
  })
  create(@CurrentUser() actor: AuthUser, @Body() dto: CreateRatingDto) {
    return this.ratings.create(actor, dto);
  }
}
