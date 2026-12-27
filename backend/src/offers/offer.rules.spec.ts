import {
  canEditOffer,
  canEndOffer,
  canRemoveOffer,
  checkOfferImage,
  checkOfferInput,
  isOfferActive,
  isOfferTargetType,
  isPercent,
  offerImagePath,
  offerStatus,
  pickBiggestOffer,
  type OfferInput,
} from './offer.rules';

const NOW = new Date('2026-12-10T12:00:00.000Z');
const hours = (h: number) => new Date(NOW.getTime() + h * 3_600_000);

const upcoming = { startsAt: hours(2), endsAt: hours(5), removedAt: null };
const active = { startsAt: hours(-1), endsAt: hours(3), removedAt: null };
const ended = { startsAt: hours(-5), endsAt: hours(-1), removedAt: null };
const removed = { startsAt: hours(2), endsAt: hours(5), removedAt: hours(-1) };

const validInput: OfferInput = {
  titleAr: 'خصم الصيف',
  titleEn: 'Summer offer',
  descriptionAr: 'خصم على كل الحجوزات',
  descriptionEn: 'Off every booking',
  discountPercent: 20,
  discountAmount: null,
  amountOff: false,
  startsAt: hours(1),
  endsAt: hours(24),
  targetType: 'appointment',
  price: null,
  offerTypeId: null,
};

describe('offer status', () => {
  it('is upcoming before the start, active inside the window, ended at the end', () => {
    expect(offerStatus(upcoming, NOW)).toBe('upcoming');
    expect(offerStatus(active, NOW)).toBe('active');
    expect(offerStatus(ended, NOW)).toBe('ended');
  });

  it('starts exactly at starts_at and ends exactly at ends_at', () => {
    const atStart = { startsAt: NOW, endsAt: hours(1), removedAt: null };
    const atEnd = { startsAt: hours(-1), endsAt: NOW, removedAt: null };
    expect(offerStatus(atStart, NOW)).toBe('active');
    expect(offerStatus(atEnd, NOW)).toBe('ended');
    expect(isOfferActive(atStart, NOW)).toBe(true);
    expect(isOfferActive(atEnd, NOW)).toBe(false);
  });

  it('is removed whatever its dates say', () => {
    expect(offerStatus(removed, NOW)).toBe('removed');
    expect(isOfferActive(removed, NOW)).toBe(false);
  });
});

describe('edit, end and remove rules', () => {
  it('edits only before the start (FR-O5)', () => {
    expect(canEditOffer(upcoming, NOW)).toBe(true);
    expect(canEditOffer(active, NOW)).toBe(false);
    expect(canEditOffer(ended, NOW)).toBe(false);
    expect(canEditOffer(removed, NOW)).toBe(false);
  });

  it('ends early only a running offer', () => {
    expect(canEndOffer(active, NOW)).toBe(true);
    expect(canEndOffer(upcoming, NOW)).toBe(false);
    expect(canEndOffer(ended, NOW)).toBe(false);
    expect(canEndOffer(removed, NOW)).toBe(false);
  });

  it('removes any offer that is not already removed', () => {
    expect(canRemoveOffer(upcoming)).toBe(true);
    expect(canRemoveOffer(active)).toBe(true);
    expect(canRemoveOffer(ended)).toBe(true);
    expect(canRemoveOffer(removed)).toBe(false);
  });
});

describe('checkOfferInput', () => {
  it('accepts a valid offer', () => {
    expect(checkOfferInput(validInput, NOW)).toEqual({ ok: true });
  });

  it('accepts a start in the past, so an offer can begin right away', () => {
    expect(checkOfferInput({ ...validInput, startsAt: hours(-1) }, NOW)).toEqual({ ok: true });
  });

  it('refuses an end that is not after the start', () => {
    const result = checkOfferInput({ ...validInput, endsAt: validInput.startsAt }, NOW);
    expect(result).toEqual({ ok: false, reason: 'The end must be after the start.' });
  });

  it('refuses an end in the past', () => {
    const result = checkOfferInput({ ...validInput, startsAt: hours(-5), endsAt: hours(-1) }, NOW);
    expect(result).toEqual({ ok: false, reason: 'The end must be in the future.' });
  });

  it('refuses discounts outside 1 to 90 percent', () => {
    expect(checkOfferInput({ ...validInput, discountPercent: 0 }, NOW).ok).toBe(false);
    expect(checkOfferInput({ ...validInput, discountPercent: 90.01 }, NOW).ok).toBe(false);
    expect(checkOfferInput({ ...validInput, discountPercent: 1 }, NOW).ok).toBe(true);
    expect(checkOfferInput({ ...validInput, discountPercent: 90 }, NOW).ok).toBe(true);
  });

  it('refuses empty or over-long titles and descriptions', () => {
    expect(checkOfferInput({ ...validInput, titleEn: ' ' }, NOW).ok).toBe(false);
    expect(checkOfferInput({ ...validInput, titleAr: 'x'.repeat(121) }, NOW).ok).toBe(false);
    expect(checkOfferInput({ ...validInput, descriptionAr: '' }, NOW).ok).toBe(false);
    expect(checkOfferInput({ ...validInput, descriptionEn: 'x'.repeat(501) }, NOW).ok).toBe(false);
  });

  it('refuses invalid dates', () => {
    expect(checkOfferInput({ ...validInput, startsAt: new Date('nope') }, NOW).ok).toBe(false);
  });

  it('accepts each offer type and refuses an unknown one (D-231)', () => {
    expect(checkOfferInput({ ...validInput, targetType: 'lab_test' }, NOW)).toEqual({ ok: true });
    expect(checkOfferInput({ ...validInput, targetType: 'medicine' }, NOW)).toEqual({ ok: true });
    expect(checkOfferInput({ ...validInput, targetType: 'surgery' as never }, NOW).ok).toBe(false);
  });
});

describe('isOfferTargetType', () => {
  it('knows the three offer types only', () => {
    expect(isOfferTargetType('appointment')).toBe(true);
    expect(isOfferTargetType('lab_test')).toBe(true);
    expect(isOfferTargetType('medicine')).toBe(true);
    expect(isOfferTargetType('')).toBe(false);
    expect(isOfferTargetType(undefined)).toBe(false);
  });
});

describe('isPercent', () => {
  it('allows two decimals and refuses a third', () => {
    expect(isPercent(12.5)).toBe(true);
    expect(isPercent(12.25)).toBe(true);
    expect(isPercent(12.255)).toBe(false);
    expect(isPercent(Number.NaN)).toBe(false);
  });
});

describe('checkOfferImage', () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
  const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0, 0]);

  it('accepts JPEG, PNG and WebP by their leading bytes', () => {
    expect(checkOfferImage(jpeg)).toEqual({ ok: true, extension: 'jpg' });
    expect(checkOfferImage(png)).toEqual({ ok: true, extension: 'png' });
    expect(checkOfferImage(webp)).toEqual({ ok: true, extension: 'webp' });
  });

  it('refuses other content, even with a picture name', () => {
    const gif = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);
    expect(checkOfferImage(gif).ok).toBe(false);
    expect(checkOfferImage(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])).ok).toBe(false);
  });

  it('refuses an empty file and a file over 2 MB', () => {
    expect(checkOfferImage(new Uint8Array(0)).ok).toBe(false);
    const big = new Uint8Array(2 * 1024 * 1024 + 1);
    big.set(jpeg, 0);
    expect(checkOfferImage(big).ok).toBe(false);
  });
});

describe('offerImagePath', () => {
  it('puts the image under the clinic and the offer id', () => {
    expect(offerImagePath('c1', 'o1', 'webp', 1000)).toBe('c1/o1-1000.webp');
    expect(offerImagePath('c1', 'o1', 'webp', 2000)).not.toBe(offerImagePath('c1', 'o1', 'webp', 1000));
  });
});

describe('fixed-amount offers (card 3 follow-up)', () => {
  const base = {
    titleAr: 'عرض',
    titleEn: 'Offer',
    descriptionAr: 'وصف',
    descriptionEn: 'Desc',
    startsAt: hours(1),
    endsAt: hours(24),
    targetType: 'appointment' as const,
    price: null,
    offerTypeId: null,
    discountAmount: 50,
    amountOff: true,
    discountPercent: null,
  };

  it('accepts an amount off without a percent', () => {
    expect(checkOfferInput(base, NOW)).toEqual({ ok: true });
  });

  it('refuses an amount that is not above 0', () => {
    expect(checkOfferInput({ ...base, discountAmount: 0 }, NOW)).toMatchObject({ ok: false });
    expect(checkOfferInput({ ...base, discountAmount: null }, NOW)).toMatchObject({ ok: false });
  });
});

describe('pickBiggestOffer (BR-15)', () => {
  const offer = (id: string, discountPercent: number, endHours: number) => ({
    id,
    discountPercent,
    endsAt: hours(endHours),
  });

  it('picks the biggest percentage, so 25 beats 10', () => {
    expect(pickBiggestOffer([offer('a', 10, 5), offer('b', 25, 3)])?.id).toBe('b');
  });

  it('on a tie, picks the offer that ends first', () => {
    expect(pickBiggestOffer([offer('late', 20, 9), offer('early', 20, 2)])?.id).toBe('early');
  });

  it('returns null when no offer is given', () => {
    expect(pickBiggestOffer([])).toBeNull();
  });

  it('a percent offer comes before a fixed-amount offer, however big the amount', () => {
    const amount = (id: string, discountAmount: number, endHours: number) => ({
      id,
      discountPercent: null,
      discountAmount,
      endsAt: hours(endHours),
    });
    expect(pickBiggestOffer([amount('cash', 500, 3), offer('pct', 5, 9)])?.id).toBe('pct');
  });

  it('between fixed-amount offers, the bigger amount wins', () => {
    const amount = (id: string, discountAmount: number) => ({
      id,
      discountPercent: null,
      discountAmount,
      endsAt: hours(4),
    });
    expect(pickBiggestOffer([amount('small', 50), amount('big', 120)])?.id).toBe('big');
  });
});

describe('general offers (card 3)', () => {
  const general = { ...validInput, targetType: 'general' as const, discountPercent: null };

  it('needs a price, not a discount', () => {
    expect(checkOfferInput({ ...general, price: 150 }, NOW).ok).toBe(true);
    expect(checkOfferInput({ ...general, price: 149.99 }, NOW).ok).toBe(true);
    expect(checkOfferInput({ ...general, price: null }, NOW).ok).toBe(false);
    expect(checkOfferInput({ ...general, price: 0 }, NOW).ok).toBe(false);
    expect(checkOfferInput({ ...general, price: 1.234 }, NOW).ok).toBe(false);
    expect(checkOfferInput({ ...general, price: Number.NaN }, NOW).ok).toBe(false);
  });

  it('keeps the discount rule for doctor visit and lab offers', () => {
    expect(checkOfferInput({ ...validInput, discountPercent: null }, NOW).ok).toBe(false);
    expect(checkOfferInput({ ...validInput, discountPercent: 20, price: null }, NOW).ok).toBe(true);
  });
});
