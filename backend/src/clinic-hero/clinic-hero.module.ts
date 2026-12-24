import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from '@supabase/supabase-js';
import { AuthModule } from '../auth/auth.module';
import { SupabaseOfferImageStore } from '../offers/offer-image-store';
import { ClinicHeroController } from './clinic-hero.controller';
import { ClinicHeroService } from './clinic-hero.service';
import { CLINIC_HERO_IMAGE_STORE } from './clinic-hero.tokens';

/** The clinic's hero picture (card 1). Uses the public image bucket that offers use, under clinic-hero/. */
@Module({
  imports: [AuthModule],
  controllers: [ClinicHeroController],
  providers: [
    ClinicHeroService,
    {
      provide: CLINIC_HERO_IMAGE_STORE,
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
})
export class ClinicHeroModule {}
