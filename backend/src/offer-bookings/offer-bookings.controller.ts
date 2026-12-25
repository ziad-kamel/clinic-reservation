import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { ApiConflictResponse, ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/auth.types';
import { GuestLabOfferBookingDto, GuestOfferBookingDto, OfferBookingsDayQueryDto } from './dto/offer-booking.dto';
import { OfferBookingsService } from './offer-bookings.service';

/** Booking a general offer (card 3). Guests type a name and phone; a signed-in patient's account is used. */
@ApiTags('offer-bookings')
@Controller()
export class OfferBookingsController {
  constructor(private readonly bookings: OfferBookingsService) {}

  /** A guest books a general offer. Open without login, like the offers list, and throttled. */
  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('offers/:id/book')
  @ApiConflictResponse({ description: 'The offer is not running, is removed, or has Book now off' })
  guestBook(@Param('id', ParseUUIDPipe) id: string, @Body() dto: GuestOfferBookingDto) {
    return this.bookings.bookAsGuest(dto.clinicId, id, dto);
  }

  /** A guest books a lab offer with the name, phone and gender they type (D-353). Open without login, and throttled. */
  @Public()
  @UseGuards(ThrottlerGuard)
  @Post('offers/:id/lab-book')
  @ApiConflictResponse({ description: 'The offer is not running or covers no lab test right now' })
  guestLabBook(@Param('id', ParseUUIDPipe) id: string, @Body() dto: GuestLabOfferBookingDto) {
    return this.bookings.bookLabAsGuest(dto.clinicId, id, dto);
  }

  /** A signed-in patient books a general offer with the name and phone on their account. */
  @Post('me/offers/:id/book')
  @ApiConflictResponse({ description: 'The offer is not running, is removed, or has Book now off' })
  patientBook(@CurrentUser() actor: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.bookings.bookForPatient(actor, id);
  }

  /** The name and phone on the signed-in patient's account, to fill the booking popup. */
  @Get('me/offer-booking-profile')
  profile(@CurrentUser() actor: AuthUser) {
    return this.bookings.profileForPatient(actor);
  }

  /** The general offer bookings of one clinic day, for the Other bookings page. Staff only. */
  @Roles('staff')
  @Get('staff/offer-bookings')
  list(@CurrentUser() actor: AuthUser, @Query() query: OfferBookingsDayQueryDto) {
    return this.bookings.listForDay(actor.clinicId, query.date);
  }
}
