import {
  checkUpload,
  cleanFileName,
  objectPathFor,
  sniffMimeType,
  TEST_RESULT_MAX_BYTES,
} from './test-result.rules';

const PDF = Buffer.from('%PDF-1.4 rest of file');
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);

describe('test result file types (card 3.4, FR-S1)', () => {
  it('recognises PDF, JPEG and PNG by their first bytes', () => {
    expect(sniffMimeType(PDF)).toBe('application/pdf');
    expect(sniffMimeType(JPEG)).toBe('image/jpeg');
    expect(sniffMimeType(PNG)).toBe('image/png');
  });

  it('accepts each allowed type with the matching extension', () => {
    expect(checkUpload({ bytes: PDF, declaredMimeType: 'application/pdf' })).toEqual({
      ok: true,
      mimeType: 'application/pdf',
      extension: 'pdf',
    });
    expect(checkUpload({ bytes: JPEG, declaredMimeType: 'image/jpeg' })).toEqual({
      ok: true,
      mimeType: 'image/jpeg',
      extension: 'jpg',
    });
    expect(checkUpload({ bytes: PNG, declaredMimeType: 'image/png' })).toEqual({
      ok: true,
      mimeType: 'image/png',
      extension: 'png',
    });
  });

  it('uses the content when the browser sends no useful type', () => {
    expect(checkUpload({ bytes: PDF, declaredMimeType: 'application/octet-stream' })).toMatchObject(
      { ok: true, mimeType: 'application/pdf' },
    );
  });

  it('refuses other types, however they are named', () => {
    expect(
      checkUpload({ bytes: Buffer.from('<html>'), declaredMimeType: 'application/pdf' }),
    ).toMatchObject({ ok: false });
    expect(
      checkUpload({ bytes: Buffer.from('GIF89a'), declaredMimeType: 'image/gif' }),
    ).toMatchObject({ ok: false });
  });

  it('refuses a PDF that is declared as a JPEG', () => {
    expect(checkUpload({ bytes: PDF, declaredMimeType: 'image/jpeg' })).toEqual({
      ok: false,
      reason: 'The file content does not match its type.',
    });
  });

  it('refuses an empty file', () => {
    expect(checkUpload({ bytes: Buffer.alloc(0) })).toEqual({
      ok: false,
      reason: 'The file is empty.',
    });
  });

  it('allows exactly 10 MB and refuses one byte more', () => {
    const exact = Buffer.alloc(TEST_RESULT_MAX_BYTES, 0x25);
    exact.write('%PDF-');
    expect(checkUpload({ bytes: exact }).ok).toBe(true);
    const over = Buffer.alloc(TEST_RESULT_MAX_BYTES + 1, 0x25);
    over.write('%PDF-');
    expect(checkUpload({ bytes: over })).toEqual({
      ok: false,
      reason: 'The file is larger than 10 MB.',
    });
  });
});

describe('storage names', () => {
  it('puts each file under its clinic and patient with a random name', () => {
    expect(objectPathFor('c', 'p', 'f', 'pdf')).toBe('c/p/f.pdf');
  });

  it('keeps folders and control characters out of the name staff see', () => {
    expect(cleanFileName('../../etc/cbc.pdf')).toBe('.._.._etc_cbc.pdf');
    expect(cleanFileName('  result\u0007.png ')).toBe('result.png');
    expect(cleanFileName('   ')).toBe('result');
    expect(cleanFileName('a'.repeat(300))).toHaveLength(200);
  });
});
