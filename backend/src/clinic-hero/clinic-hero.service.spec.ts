import { BadRequestException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { ClinicHeroService } from './clinic-hero.service';

const PNG_HEADER = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const actor = { clinicId: '11111111-1111-4111-8111-111111111111' } as AuthUser;

function setup(previousPath: string | null = null) {
  const prisma = {
    clinic: {
      findUnique: jest.fn().mockResolvedValue({ heroImagePath: previousPath }),
      update: jest.fn().mockResolvedValue({}),
    },
  };
  const images = {
    upload: jest.fn().mockResolvedValue(undefined),
    remove: jest.fn().mockResolvedValue(undefined),
    publicUrl: jest.fn((path: string) => `https://example.test/${path}`),
  };
  const service = new ClinicHeroService(prisma as never, images);
  return { service, prisma, images };
}

describe('ClinicHeroService', () => {
  it('returns no URL when the clinic has no picture (gradient stays)', async () => {
    const { service } = setup(null);
    await expect(service.picture(actor.clinicId)).resolves.toEqual({ url: null });
  });

  it('stores a PNG under clinic-hero and saves the path on the clinic', async () => {
    const { service, prisma, images } = setup(null);
    const result = await service.upload(actor, { buffer: PNG_HEADER, mimetype: 'image/png' });
    expect(images.upload).toHaveBeenCalledTimes(1);
    const storedPath = images.upload.mock.calls[0][0] as string;
    expect(storedPath).toMatch(new RegExp(`^clinic-hero/${actor.clinicId}/.+\\.png$`));
    expect(prisma.clinic.update).toHaveBeenCalledWith({
      where: { id: actor.clinicId },
      data: { heroImagePath: storedPath },
    });
    expect(result.url).toBe(`https://example.test/${storedPath}`);
  });

  it('removes the previous picture after a new one is stored', async () => {
    const { service, images } = setup('clinic-hero/old.jpg');
    await service.upload(actor, { buffer: PNG_HEADER, mimetype: 'image/png' });
    expect(images.remove).toHaveBeenCalledWith('clinic-hero/old.jpg');
  });

  it('removes the picture and its file, so the gradient returns', async () => {
    const { service, prisma, images } = setup('clinic-hero/current.png');
    const result = await service.remove(actor);
    expect(prisma.clinic.update).toHaveBeenCalledWith({
      where: { id: actor.clinicId },
      data: { heroImagePath: null },
    });
    expect(images.remove).toHaveBeenCalledWith('clinic-hero/current.png');
    expect(result).toEqual({ url: null });
  });

  it('removing when there is no picture does nothing', async () => {
    const { service, prisma, images } = setup(null);
    await expect(service.remove(actor)).resolves.toEqual({ url: null });
    expect(prisma.clinic.update).not.toHaveBeenCalled();
    expect(images.remove).not.toHaveBeenCalled();
  });

  it('refuses a missing file and a non-image file', async () => {
    const { service, images } = setup();
    await expect(service.upload(actor, undefined)).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.upload(actor, { buffer: Buffer.from('not an image'), mimetype: 'text/plain' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(images.upload).not.toHaveBeenCalled();
  });
});
