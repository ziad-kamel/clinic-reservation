import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from '@supabase/supabase-js';
import { AuthModule } from '../auth/auth.module';
import { AuditModule } from '../audit/audit.module';
import { OffersController } from './offers.controller';
import { PublicOffersController } from './public-offers.controller';
import { OFFER_IMAGE_STORE, SupabaseOfferImageStore } from './offer-image-store';
import { OffersService } from './offers.service';

/** Offers: the marketer's management (card 6.1) and the public list of active offers (card 6.2). */
@Module({
  imports: [AuthModule, AuditModule],
  controllers: [OffersController, PublicOffersController],
  providers: [
    OffersService,
    {
      provide: OFFER_IMAGE_STORE,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const url = config.get<string>('SUPABASE_URL');
        const key = config.get<string>('SUPABASE_SECRET_KEY');
        const client =
          url && key
            ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
            : null;
        return new SupabaseOfferImageStore(
          client,
          config.get<string>('STORAGE_BUCKET_OFFER_IMAGES') ?? 'offer-images',
          url ?? null,
        );
      },
    },
  ],
  exports: [OffersService],
})
export class OffersModule {}
