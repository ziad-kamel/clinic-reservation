/**
 * Test result files (card 3.4, FR-S1). Only PDF, JPEG and PNG up to 10 MB are accepted.
 * The type is decided from the file's first bytes, not from the name or the browser's label.
 */
export const TEST_RESULT_MAX_BYTES = 10 * 1024 * 1024;
export const SIGNED_URL_SECONDS = 300;

export const ALLOWED_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'] as const;
export type TestResultMimeType = (typeof ALLOWED_MIME_TYPES)[number];

const EXTENSION: Record<TestResultMimeType, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
};

/** The type named by the file's leading bytes, or null when it is none of the allowed types. */
export function sniffMimeType(bytes: Uint8Array): TestResultMimeType | null {
  const starts = (signature: number[]) => signature.every((byte, i) => bytes[i] === byte);
  if (starts([0x25, 0x50, 0x44, 0x46, 0x2d])) return 'application/pdf'; // %PDF-
  if (starts([0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  return null;
}

export type UploadCheck =
  { ok: true; mimeType: TestResultMimeType; extension: string } | { ok: false; reason: string };

export function checkUpload(input: { bytes: Uint8Array; declaredMimeType?: string }): UploadCheck {
  if (input.bytes.length === 0) {
    return { ok: false, reason: 'The file is empty.' };
  }
  if (input.bytes.length > TEST_RESULT_MAX_BYTES) {
    return { ok: false, reason: 'The file is larger than 10 MB.' };
  }
  const detected = sniffMimeType(input.bytes);
  if (!detected) {
    return { ok: false, reason: 'Only PDF, JPEG and PNG files can be uploaded.' };
  }
  const declared = input.declaredMimeType;
  if (
    declared &&
    (ALLOWED_MIME_TYPES as readonly string[]).includes(declared) &&
    declared !== detected
  ) {
    return { ok: false, reason: 'The file content does not match its type.' };
  }
  return { ok: true, mimeType: detected, extension: EXTENSION[detected] };
}

/** Where the file sits in the private bucket: clinic, then patient, then a random id, so names never leak. */
export function objectPathFor(
  clinicId: string,
  patientId: string,
  fileId: string,
  extension: string,
): string {
  return `${clinicId}/${patientId}/${fileId}.${extension}`;
}

/** The name staff see: no folders, no control characters, at most 200 characters. */
export function cleanFileName(original: string): string {
  const withoutControls = Array.from(original.replace(/[\\/]/g, '_'))
    .filter((ch) => ch.charCodeAt(0) >= 32 && ch.charCodeAt(0) !== 127)
    .join('');
  const cleaned = withoutControls.trim().slice(0, 200);
  return cleaned.length > 0 ? cleaned : 'result';
}
