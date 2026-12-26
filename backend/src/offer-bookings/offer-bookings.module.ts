import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DoctorsModule } from '../doctors/doctors.module';
import { OfferBookingsController } from './offer-bookings.controller';
import { OfferBookingsService } from './offer-bookings.service';

/** Booking a general offer, a lab offer and a doctor offer as a guest, and the staff list of those bookings (card 3, D-355). */
@Module({
  imports: [AuthModule, DoctorsModule],
  controllers: [OfferBookingsController],
  providers: [OfferBookingsService],
})
export class OfferBookingsModule {}
