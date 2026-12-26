import { randomUUID } from 'node:crypto';
import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { checkOfferImage } from '../offers/offer.rules';
import type { OfferImageStore } from '../offers/offer-image-store';
import { PrismaService } from '../prisma/prisma.service';
import { checkHeroText, type HeroTextInput, type HeroTextValue } from './clinic-hero-text.rules';
import { CLINIC_HERO_IMAGE_STORE } from './clinic-hero.tokens';

export interface UploadedHeroImage {
  buffer: Buffer;
  mimetype: string;
}

export interface HeroPicture {
  url: string | null;
}

/** The clinic's one hero picture (card 1). The file sits in the public image bucket, under clinic-hero/. */
@Injectable()
export class ClinicHeroService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CLINIC_HERO_IMAGE_STORE) private readonly images: OfferImageStore,
  ) {}

  /** The public URL of the clinic's picture, or null when none is uploaded. */
  async picture(clinicId: string): Promise<HeroPicture> {
    const clinic = await this.prisma.clinic.findUnique({
      where: { id: clinicId },
      select: { heroImagePath: true },
    });
    if (!clinic?.heroImagePath) return { url: null };
    return { url: this.images.publicUrl(clinic.heroImagePath) };
  }

  /** Manager uploads the picture. The new file replaces the old one. JPEG, PNG or WebP, 2 MB at most. */
  async upload(actor: AuthUser, image: UploadedHeroImage | undefined): Promise<HeroPicture> {
    if (!image) throw new BadRequestException('Choose a picture for the clinic.');
    const check = checkOfferImage(image.buffer);
    if (!check.ok) throw new BadRequestException(check.reason);

    const previous = await this.prisma.clinic.findUnique({
      where: { id: actor.clinicId },
      select: { heroImagePath: true },
    });
    const path = `clinic-hero/${actor.clinicId}/${randomUUID()}.${check.extension}`;
    await this.images.upload(path, image.buffer, image.mimetype);
    await this.prisma.clinic.update({
      where: { id: actor.clinicId },
      data: { heroImagePath: path },
    });
    if (previous?.heroImagePath) {
      await this.images.remove(previous.heroImagePath).catch(() => undefined);
    }
    return { url: this.images.publicUrl(path) };
  }

  /** Manager removes the picture. The patient home goes back to the gradient. */
  async remove(actor: AuthUser): Promise<HeroPicture> {
    const current = await this.prisma.clinic.findUnique({
      where: { id: actor.clinicId },
      select: { heroImagePath: true },
    });
    if (current?.heroImagePath) {
      await this.prisma.clinic.update({
        where: { id: actor.clinicId },
        data: { heroImagePath: null },
      });
      await this.images.remove(current.heroImagePath).catch(() => undefined);
    }
    return { url: null };
  }

  /** The hero text and colour, as the manager saved them. Null for a language means its built-in text. */
  async text(clinicId: string): Promise<HeroTextValue> {
    const clinic = await this.prisma.clinic.findUnique({
      where: { id: clinicId },
      select: { heroTextAr: true, heroTextEn: true, heroTextColor: true },
    });
    return {
      ar: clinic?.heroTextAr ?? null,
      en: clinic?.heroTextEn ?? null,
      color: clinic?.heroTextColor ?? null,
    };
  }

  /** Manager saves the hero text and colour. Empty values go back to the built-in text and colour (D-356, D-357). */
  async updateText(actor: AuthUser, input: HeroTextInput): Promise<HeroTextValue> {
    const check = checkHeroText(input);
    if (!check.ok) throw new BadRequestException(check.reason);
    await this.prisma.clinic.update({
      where: { id: actor.clinicId },
      data: {
        heroTextAr: check.value.ar,
        heroTextEn: check.value.en,
        heroTextColor: check.value.color,
      },
    });
    return check.value;
  }
}
