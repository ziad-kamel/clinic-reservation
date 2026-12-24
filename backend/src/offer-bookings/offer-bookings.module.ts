import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OfferBookingsController } from './offer-bookings.controller';
import { OfferBookingsService } from './offer-bookings.service';

/** Booking a general offer, and the staff list of those bookings (card 3, 24 Dec). */
@Module({
  imports: [AuthModule],
  controllers: [OfferBookingsController],
  providers: [OfferBookingsService],
})
export class OfferBookingsModule {}
