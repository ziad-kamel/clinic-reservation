import { BadRequestException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { DoctorsService } from './doctors.service';
import type { DoctorPhotoStore } from './doctor-photo-store';

const actor = { subjectId: 'user-1', clinicId: 'clinic-1', role: 'doctor' } as unknown as AuthUser;
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00]);

function fakes(existingPhoto: string | null = null) {
  const doctorRow = {
    id: 'doc-1',
    price: 100,
    consultationPrice: null,
    photoPath: existingPhoto,
    slotMinutes: 15,
    specialty: null,
    user: { id: 'user-1', fullName: 'Dr X', email: 'x@clinic.local' },
  };
  const prisma = {
    doctor: {
      findFirst: jest.fn().mockResolvedValue({ id: 'doc-1', photoPath: existingPhoto }),
      update: jest.fn().mockImplementation(async ({ data }) => ({ ...doctorRow, ...data })),
    },
  };
  const photos: jest.Mocked<DoctorPhotoStore> = {
    upload: jest.fn().mockResolvedValue(undefined),
    remove: jest.fn().mockResolvedValue(undefined),
    publicUrl: jest.fn((path: string | null) => (path ? `https://cdn.test/${path}` : null)),
  };
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const service = new DoctorsService(prisma as never, audit as never, photos);
  return { service, prisma, photos, audit };
}

describe('DoctorsService: consultation price and photo', () => {
  it('leaves the consultation price unchanged when the field is omitted', async () => {
    const { service, prisma } = fakes();
    await service.updateOwnProfile(actor, { price: 100, slotMinutes: 15 } as never);
    expect(prisma.doctor.update.mock.calls[0][0].data).not.toHaveProperty('consultationPrice');
  });

  it('sets the consultation price when given, and clears it on null', async () => {
    const { service, prisma } = fakes();
    await service.updateOwnProfile(actor, {
      price: 100,
      slotMinutes: 15,
      consultationPrice: 250,
    } as never);
    expect(prisma.doctor.update.mock.calls[0][0].data.consultationPrice).toBe(250);
    await service.updateOwnProfile(actor, {
      price: 100,
      slotMinutes: 15,
      consultationPrice: null,
    } as never);
    expect(prisma.doctor.update.mock.calls[1][0].data.consultationPrice).toBeNull();
  });

  it('refuses a photo that is not an image, before anything is stored', async () => {
    const { service, photos } = fakes();
    await expect(
      service.setOwnPhoto(
        actor,
        { buffer: Buffer.from('%PDF-1.4'), mimetype: 'application/pdf' },
        1,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(photos.upload).not.toHaveBeenCalled();
  });

  it('refuses a request with no photo', async () => {
    const { service } = fakes();
    await expect(service.setOwnPhoto(actor, undefined, 1)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('stores the new photo, saves its path and returns a public URL', async () => {
    const { service, photos } = fakes();
    const profile = await service.setOwnPhoto(actor, { buffer: JPEG, mimetype: 'image/jpeg' }, 42);
    expect(photos.upload).toHaveBeenCalledWith('clinic-1/doc-1-42.jpg', JPEG, 'image/jpeg');
    expect(profile.photoUrl).toBe('https://cdn.test/clinic-1/doc-1-42.jpg');
    expect(photos.remove).not.toHaveBeenCalled();
  });

  it('removes the old photo only after the new one is saved', async () => {
    const { service, photos } = fakes('clinic-1/doc-1-7.png');
    await service.setOwnPhoto(actor, { buffer: JPEG, mimetype: 'image/jpeg' }, 42);
    expect(photos.remove).toHaveBeenCalledTimes(1);
    expect(photos.remove).toHaveBeenCalledWith('clinic-1/doc-1-7.png');
  });

  it('removes the new file again if saving its path fails', async () => {
    const { service, prisma, photos } = fakes();
    prisma.doctor.update.mockRejectedValueOnce(new Error('db down'));
    await expect(
      service.setOwnPhoto(actor, { buffer: JPEG, mimetype: 'image/jpeg' }, 42),
    ).rejects.toThrow('db down');
    expect(photos.remove).toHaveBeenCalledWith('clinic-1/doc-1-42.jpg');
  });
});

describe('DoctorsService: super admin edits another doctor (D-366)', () => {
  const admin = {
    subjectId: 'admin-1',
    clinicId: 'clinic-1',
    role: 'super_admin',
  } as unknown as AuthUser;

  it('looks up the chosen doctor and records the admin as the actor', async () => {
    const { service, prisma, audit } = fakes();
    await service.updateOwnProfile(admin, { price: 120, slotMinutes: 20 } as never, 'user-9');
    expect(prisma.doctor.findFirst.mock.calls[0][0].where).toEqual({
      userId: 'user-9',
      clinicId: 'clinic-1',
    });
    expect(audit.record).toHaveBeenCalledWith(admin, 'update', 'doctors', 'doc-1');
  });

  it('keeps the signed-in doctor as the default target', async () => {
    const { service, prisma } = fakes();
    prisma.doctor.findFirst.mockResolvedValueOnce(null);
    await expect(service.getOwnProfile(actor)).rejects.toThrow('Doctor profile not found.');
    expect(prisma.doctor.findFirst.mock.calls[0][0].where.userId).toBe('user-1');
  });
});
