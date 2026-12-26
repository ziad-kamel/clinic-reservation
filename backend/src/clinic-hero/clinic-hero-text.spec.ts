import { BadRequestException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { ClinicHeroService } from './clinic-hero.service';
import { checkHeroText, HERO_TEXT_MAX_LENGTH } from './clinic-hero-text.rules';

const actor = { clinicId: '11111111-1111-4111-8111-111111111111' } as AuthUser;

function setup(
  stored: {
    heroTextAr?: string | null;
    heroTextEn?: string | null;
    heroTextColor?: string | null;
  } = {},
) {
  const prisma = {
    clinic: {
      findUnique: jest.fn().mockResolvedValue({
        heroTextAr: stored.heroTextAr ?? null,
        heroTextEn: stored.heroTextEn ?? null,
        heroTextColor: stored.heroTextColor ?? null,
      }),
      update: jest.fn().mockResolvedValue({}),
    },
  };
  const images = { upload: jest.fn(), remove: jest.fn(), publicUrl: jest.fn() };
  const service = new ClinicHeroService(prisma as never, images as never);
  return { service, prisma };
}

describe('checkHeroText', () => {
  it('empty values mean the built-in text and colour', () => {
    expect(checkHeroText({ textAr: '  ', textEn: '', color: null })).toEqual({
      ok: true,
      value: { ar: null, en: null, color: null },
    });
  });

  it('trims the text and lower-cases the colour', () => {
    expect(
      checkHeroText({ textAr: ' احجز *زيارتك* ', textEn: 'Book *now*', color: '#FFAA00' }),
    ).toEqual({
      ok: true,
      value: { ar: 'احجز *زيارتك*', en: 'Book *now*', color: '#ffaa00' },
    });
  });

  it('refuses a colour that is not #rrggbb', () => {
    for (const color of ['red', '#fff', '#gggggg', 'rgb(1,2,3)']) {
      expect(checkHeroText({ color }).ok).toBe(false);
    }
  });

  it('refuses text over the length limit or with a line break', () => {
    expect(checkHeroText({ textEn: 'x'.repeat(HERO_TEXT_MAX_LENGTH + 1) }).ok).toBe(false);
    expect(checkHeroText({ textEn: 'x'.repeat(HERO_TEXT_MAX_LENGTH) }).ok).toBe(true);
    expect(checkHeroText({ textAr: 'سطر\nثان' }).ok).toBe(false);
  });
});

describe('ClinicHeroService hero text', () => {
  it('returns nulls when nothing is saved (built-in text and colour)', async () => {
    const { service } = setup();
    await expect(service.text(actor.clinicId)).resolves.toEqual({
      ar: null,
      en: null,
      color: null,
    });
  });

  it('returns the saved text and colour', async () => {
    const { service } = setup({ heroTextAr: 'نص', heroTextEn: 'Text', heroTextColor: '#112233' });
    await expect(service.text(actor.clinicId)).resolves.toEqual({
      ar: 'نص',
      en: 'Text',
      color: '#112233',
    });
  });

  it('saves the checked values on the manager clinic', async () => {
    const { service, prisma } = setup();
    const result = await service.updateText(actor, {
      textAr: 'نص',
      textEn: ' Text ',
      color: '#ABCDEF',
    });
    expect(prisma.clinic.update).toHaveBeenCalledWith({
      where: { id: actor.clinicId },
      data: { heroTextAr: 'نص', heroTextEn: 'Text', heroTextColor: '#abcdef' },
    });
    expect(result).toEqual({ ar: 'نص', en: 'Text', color: '#abcdef' });
  });

  it('empty values clear the saved text and colour', async () => {
    const { service, prisma } = setup({
      heroTextAr: 'old',
      heroTextEn: 'old',
      heroTextColor: '#000000',
    });
    await service.updateText(actor, { textAr: '', textEn: null, color: '' });
    expect(prisma.clinic.update).toHaveBeenCalledWith({
      where: { id: actor.clinicId },
      data: { heroTextAr: null, heroTextEn: null, heroTextColor: null },
    });
  });

  it('refuses a bad colour and saves nothing', async () => {
    const { service, prisma } = setup();
    await expect(service.updateText(actor, { color: 'blue' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.clinic.update).not.toHaveBeenCalled();
  });
});
