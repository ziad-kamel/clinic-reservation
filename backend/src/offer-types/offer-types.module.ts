import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AuditModule } from '../audit/audit.module';
import { OfferTypesController } from './offer-types.controller';
import { OfferTypesService } from './offer-types.service';

/** Offer types (card 3): the kinds of offer the marketer runs, with the Book now toggle. */
@Module({
  imports: [AuthModule, AuditModule],
  controllers: [OfferTypesController],
  providers: [OfferTypesService],
})
export class OfferTypesModule {}
