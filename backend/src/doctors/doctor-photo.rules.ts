import { checkOfferImage, OFFER_IMAGE_MAX_BYTES } from '../offers/offer.rules';

/** 2 MB, the same limit as offer images (D-211). */
export const DOCTOR_PHOTO_MAX_BYTES = OFFER_IMAGE_MAX_BYTES;

/**
 * Doctor photos (D-211): JPEG, PNG or WebP, 2 MB at most. The same file check as offer images,
 * so the two stay in step.
 */
export interface UploadedDoctorPhoto {
  buffer: Buffer;
  mimetype: string;
}

export type PhotoCheck = { ok: true; extension: string } | { ok: false; reason: string };

export function checkDoctorPhoto(bytes: Uint8Array): PhotoCheck {
  const check = checkOfferImage(bytes);
  return check.ok ? check : { ok: false, reason: check.reason.replace('The image', 'The photo') };
}

/**
 * Where the photo sits in the public bucket: clinic, then doctor, then a version number. A new
 * version gets a new name, so a browser never shows the old photo from its cache.
 */
export function doctorPhotoPath(
  clinicId: string,
  doctorId: string,
  extension: string,
  version: number,
): string {
  return `${clinicId}/${doctorId}-${version}.${extension}`;
}
