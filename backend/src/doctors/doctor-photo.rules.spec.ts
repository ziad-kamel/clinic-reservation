import { checkDoctorPhoto, doctorPhotoPath, DOCTOR_PHOTO_MAX_BYTES } from './doctor-photo.rules';

const JPEG = [0xff, 0xd8, 0xff, 0xe0, 0x00];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00];
const WEBP = [0x52, 0x49, 0x46, 0x46, 0x10, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50];

describe('checkDoctorPhoto', () => {
  it.each([
    ['jpg', JPEG],
    ['png', PNG],
    ['webp', WEBP],
  ])('accepts a %s by its file signature', (extension, bytes) => {
    expect(checkDoctorPhoto(Uint8Array.from(bytes))).toEqual({ ok: true, extension });
  });

  it('refuses a file that is not an image, by its contents and not its name', () => {
    const result = checkDoctorPhoto(Uint8Array.from([0x25, 0x50, 0x44, 0x46]));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toMatch(/JPEG, PNG and WebP/);
  });

  it('refuses an empty file', () => {
    expect(checkDoctorPhoto(new Uint8Array(0)).ok).toBe(false);
  });

  it('refuses a photo over 2 MB and says it is a photo', () => {
    const big = new Uint8Array(DOCTOR_PHOTO_MAX_BYTES + 1);
    big.set(JPEG, 0);
    const result = checkDoctorPhoto(big);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toMatch(/photo is larger than 2 MB/);
  });
});

describe('doctorPhotoPath', () => {
  it('puts the photo under the clinic and carries a version, so a new upload is never cached', () => {
    expect(doctorPhotoPath('c1', 'd1', 'jpg', 1700000000000)).toBe('c1/d1-1700000000000.jpg');
  });
});
