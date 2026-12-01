import { ConflictException, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../../auth/auth.types';
import type { AuditService } from '../../audit/audit.service';
import type { PrismaService } from '../../prisma/prisma.service';
import type { TestResultStore } from './test-result-store';
import { TestResultsService } from './test-results.service';

const CLINIC = '11111111-1111-4111-8111-111111111111';
const PATIENT = '44444444-4444-4444-8444-444444444444';
const VISIT = '99999999-9999-4999-8999-999999999999';
const STAFF = '66666666-6666-4666-8666-666666666666';
const actor: AuthUser = { subjectType: 'staff', subjectId: STAFF, clinicId: CLINIC, role: 'staff' };

const PDF = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(100, 0x20)]);

function build(opts: { patientFound?: boolean; visitFound?: boolean; createFails?: boolean } = {}) {
  const prisma = {
    patient: {
      findFirst: jest.fn().mockResolvedValue(opts.patientFound === false ? null : { id: PATIENT }),
    },
    appointment: {
      findFirst: jest.fn().mockResolvedValue(opts.visitFound === false ? null : { id: VISIT }),
    },
    testResult: {
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        if (opts.createFails) throw new ConflictException('db down');
        return {
          id: data.id,
          fileName: data.fileName,
          mimeType: data.mimeType,
          sizeBytes: data.sizeBytes,
          appointmentId: data.appointmentId,
          createdAt: new Date('2026-12-01T10:00:00Z'),
          storagePath: data.storagePath,
        };
      }),
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'r1', storagePath: `${CLINIC}/${PATIENT}/r1.pdf` }),
      findMany: jest.fn().mockResolvedValue([]),
    },
  };
  const store: jest.Mocked<TestResultStore> = {
    upload: jest.fn().mockResolvedValue(undefined),
    remove: jest.fn().mockResolvedValue(undefined),
    signedUrl: jest.fn().mockResolvedValue('https://storage.example/signed'),
  };
  const audit = {
    record: jest.fn().mockResolvedValue(undefined),
    recordView: jest.fn().mockResolvedValue(undefined),
  };
  const service = new TestResultsService(
    prisma as unknown as PrismaService,
    audit as unknown as AuditService,
    store,
  );
  return { service, prisma, store, audit };
}

describe('uploading a test result (card 3.4, FR-S1)', () => {
  it('stores the file under the clinic and patient, and records a row and an audit entry', async () => {
    const { service, store, prisma, audit } = build();
    const view = await service.upload(
      actor,
      { patientId: PATIENT },
      { buffer: PDF, originalname: 'cbc.pdf', mimetype: 'application/pdf' },
    );

    const path = store.upload.mock.calls[0][0];
    expect(path).toMatch(new RegExp(`^${CLINIC}/${PATIENT}/[0-9a-f-]{36}\\.pdf$`));
    expect(store.upload.mock.calls[0][2]).toBe('application/pdf');
    expect(prisma.testResult.create.mock.calls[0][0].data).toMatchObject({
      clinicId: CLINIC,
      patientId: PATIENT,
      uploadedByUserId: STAFF,
      storagePath: path,
      fileName: 'cbc.pdf',
      sizeBytes: PDF.length,
    });
    expect(audit.record).toHaveBeenCalledWith(actor, 'create', 'test_results', expect.any(String));
    expect(view.fileName).toBe('cbc.pdf');
  });

  it('links the result to a visit of the same patient', async () => {
    const { service, prisma } = build();
    await service.upload(
      actor,
      { patientId: PATIENT, appointmentId: VISIT },
      { buffer: PDF, originalname: 'x.pdf', mimetype: 'application/pdf' },
    );
    expect(prisma.appointment.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ patientId: PATIENT }) }),
    );
    expect(prisma.testResult.create.mock.calls[0][0].data.appointmentId).toBe(VISIT);
  });

  it('refuses a visit that belongs to another patient', async () => {
    const { service, store } = build({ visitFound: false });
    await expect(
      service.upload(
        actor,
        { patientId: PATIENT, appointmentId: VISIT },
        { buffer: PDF, originalname: 'x.pdf', mimetype: 'application/pdf' },
      ),
    ).rejects.toThrow(NotFoundException);
    expect(store.upload).not.toHaveBeenCalled();
  });

  it('refuses a patient from another clinic', async () => {
    const { service, store } = build({ patientFound: false });
    await expect(
      service.upload(
        actor,
        { patientId: PATIENT },
        { buffer: PDF, originalname: 'x.pdf', mimetype: 'application/pdf' },
      ),
    ).rejects.toThrow('Patient not found.');
    expect(store.upload).not.toHaveBeenCalled();
  });

  it('removes the stored file when the row cannot be written', async () => {
    const { service, store } = build({ createFails: true });
    await expect(
      service.upload(
        actor,
        { patientId: PATIENT },
        { buffer: PDF, originalname: 'x.pdf', mimetype: 'application/pdf' },
      ),
    ).rejects.toThrow('db down');
    expect(store.remove).toHaveBeenCalledWith(store.upload.mock.calls[0][0]);
  });

  it('refuses a file whose content is not a PDF, JPEG or PNG, even when the name says so', async () => {
    const { service, store } = build();
    await expect(
      service.upload(
        actor,
        { patientId: PATIENT },
        {
          buffer: Buffer.from('MZ\x90\x00 not an image'),
          originalname: 'scan.pdf',
          mimetype: 'application/pdf',
        },
      ),
    ).rejects.toThrow('Only PDF, JPEG and PNG');
    expect(store.upload).not.toHaveBeenCalled();
  });
});

describe('opening a test result (card 3.4)', () => {
  it('returns a link that lasts 5 minutes and records the view', async () => {
    const { service, store, audit } = build();
    const result = await service.signedUrl(actor, 'r1');
    expect(store.signedUrl).toHaveBeenCalledWith(`${CLINIC}/${PATIENT}/r1.pdf`, 300);
    expect(result).toEqual({ url: 'https://storage.example/signed', expiresInSeconds: 300 });
    expect(audit.recordView).toHaveBeenCalledWith(actor, 'test_results', 'r1');
  });

  it('does not sign a link for a result in another clinic', async () => {
    const { service, prisma, store } = build();
    prisma.testResult.findFirst.mockResolvedValueOnce(null);
    await expect(service.signedUrl(actor, 'r1')).rejects.toThrow('Test result not found.');
    expect(store.signedUrl).not.toHaveBeenCalled();
  });
});
