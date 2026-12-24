import { ValidationPipe } from '@nestjs/common';
import { OfferFieldsDto } from './offer.dto';
import { OfferTypeFieldsDto } from '../../offer-types/dto/offer-type.dto';

/** The app's global pipe refuses unknown fields, so every field the form sends must be declared (card 3 follow-up). */
const pipe = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });

describe('offer form DTOs accept the fields the dashboard sends', () => {
  it('accepts the amount off, and empty percent and price', async () => {
    const body = {
      titleAr: 'عرض', titleEn: 'Offer', descriptionAr: 'وصف', descriptionEn: 'Desc',
      offerTypeId: 'x', targetType: '', discountPercent: '', discountAmount: '50', price: '',
      startsAt: '2026-12-24T10:00:00.000Z', endsAt: '2026-12-30T10:00:00.000Z',
      allLabTests: 'true', labTestIds: '',
    };
    await expect(pipe.transform(body, { type: 'body', metatype: OfferFieldsDto })).resolves.toBeDefined();
  });

  it('accepts the offer type discount mode', async () => {
    const body = { nameAr: 'كشف', nameEn: 'Checkup', specialtyId: '', bookNow: true, discountMode: 'amount' };
    await expect(pipe.transform(body, { type: 'body', metatype: OfferTypeFieldsDto })).resolves.toBeDefined();
  });
});
