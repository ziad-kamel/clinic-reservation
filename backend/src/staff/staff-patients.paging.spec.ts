import type { AuditService } from '../audit/audit.service';
import type { AuthService } from '../auth/auth.service';
import type { AuthUser } from '../auth/auth.types';
import type { PrismaService } from '../prisma/prisma.service';
import { SearchPatientsQueryDto } from './dto/staff-patients.dto';
import { StaffPatientsService } from './staff-patients.service';

const CLINIC = '11111111-1111-4111-8111-111111111111';
const actor: AuthUser = {
  subjectType: 'staff',
  subjectId: '66666666-6666-4666-8666-666666666666',
  clinicId: CLINIC,
  role: 'staff',
};

const ROW = {
  id: '44444444-4444-4444-8444-444444444444',
  fullName: 'Ahmed Ali',
  phone: '+201012345678',
  consentWhatsapp: true,
  createdAt: new Date('2026-12-01T00:00:00Z'),
  patientType: { id: 't', code: 'normal', nameAr: 'عادي', nameEn: 'Normal', discountPercent: 0 },
};

function build(total = 23, rows: unknown[] = [ROW]) {
  const findMany = jest.fn().mockResolvedValue(rows);
  const count = jest.fn().mockResolvedValue(total);
  const prisma = {
    patient: { findMany, count },
    $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
  };
  const service = new StaffPatientsService(
    prisma as unknown as PrismaService,
    { record: jest.fn() } as unknown as AuditService,
    {} as unknown as AuthService,
  );
  return { service, findMany, count };
}

describe('patients page paging (card 11.5, D-217)', () => {
  it('lists 10 patients per page, A to Z with the id as tie-breaker', async () => {
    const { service, findMany } = build();
    await service.search(actor, { page: 1, pageSize: 10 } as SearchPatientsQueryDto);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { clinicId: CLINIC },
        orderBy: [{ fullName: 'asc' }, { id: 'asc' }],
        skip: 0,
        take: 10,
      }),
    );
  });

  it('skips the rows of earlier pages', async () => {
    const { service, findMany } = build();
    await service.search(actor, { page: 3, pageSize: 10 } as SearchPatientsQueryDto);
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 20, take: 10 }));
  });

  it('returns the items, the total, and the page it is on', async () => {
    const { service } = build(23);
    const result = await service.search(actor, { page: 2, pageSize: 10 } as SearchPatientsQueryDto);
    expect(result).toMatchObject({ total: 23, page: 2, pageSize: 10 });
    expect(result.items).toEqual([expect.objectContaining({ id: ROW.id, fullName: 'Ahmed Ali' })]);
  });

  it('uses 50 per page when no page size is sent, so the desk search keeps its old reach', async () => {
    const { service, findMany } = build();
    await service.search(actor, {} as SearchPatientsQueryDto);
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 0, take: 50 }));
  });

  it('a search term narrows the list by name or phone, and paging still applies', async () => {
    const { service, findMany, count } = build();
    await service.search(actor, { q: 'ahmed', page: 1, pageSize: 10 } as SearchPatientsQueryDto);
    const where = findMany.mock.calls[0][0].where;
    expect(where.OR).toEqual([{ fullName: { contains: 'ahmed', mode: 'insensitive' } }]);
    expect(count).toHaveBeenCalledWith({ where });
  });

  it('a phone-like term also matches on the phone digits', async () => {
    const { service, findMany } = build();
    await service.search(actor, { q: '01012345678', page: 1, pageSize: 10 } as SearchPatientsQueryDto);
    expect(findMany.mock.calls[0][0].where.OR).toEqual([
      { phone: { contains: '1012345678' } },
      { fullName: { contains: '01012345678', mode: 'insensitive' } },
    ]);
  });

  it('a blank term lists everyone', async () => {
    const { service, findMany } = build();
    await service.search(actor, { q: '   ' } as SearchPatientsQueryDto);
    expect(findMany.mock.calls[0][0].where).toEqual({ clinicId: CLINIC });
  });
});

describe('patient type filter (card 11.6, D-218)', () => {
  const TYPE = '55555555-5555-4555-8555-555555555555';

  it('narrows the list to one patient type, and only inside this clinic', async () => {
    const { service, findMany, count } = build();
    await service.search(actor, { patientTypeId: TYPE, page: 1, pageSize: 10 } as SearchPatientsQueryDto);
    const where = findMany.mock.calls[0][0].where;
    expect(where).toEqual({ clinicId: CLINIC, patientTypeId: TYPE });
    expect(count).toHaveBeenCalledWith({ where });
  });

  it('combines with the text search', async () => {
    const { service, findMany } = build();
    await service.search(actor, { q: 'ahmed', patientTypeId: TYPE, page: 1, pageSize: 10 } as SearchPatientsQueryDto);
    expect(findMany.mock.calls[0][0].where).toEqual({
      clinicId: CLINIC,
      patientTypeId: TYPE,
      OR: [{ fullName: { contains: 'ahmed', mode: 'insensitive' } }],
    });
  });

  it('without a type, every type is listed', async () => {
    const { service, findMany } = build();
    await service.search(actor, { page: 1, pageSize: 10 } as SearchPatientsQueryDto);
    expect(findMany.mock.calls[0][0].where).not.toHaveProperty('patientTypeId');
  });
});
