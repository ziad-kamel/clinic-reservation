import { BreakGamesService } from './break-games.service';
import type { AuthUser } from '../auth/auth.types';

const actor: AuthUser = { subjectType: 'staff', subjectId: 'chef-1', clinicId: 'clinic-1', role: 'chef_admin' };

function setup(stored: string[] | null) {
  const prisma = {
    clinic: {
      findUnique: jest.fn().mockResolvedValue(stored === null ? null : { breakGamesOff: stored }),
      update: jest.fn().mockResolvedValue({}),
    },
  };
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const service = new BreakGamesService(prisma as never, audit as never);
  return { service, prisma, audit };
}

describe('BreakGamesService (D-377)', () => {
  it('returns no switched-off games when the clinic has none stored', async () => {
    const { service } = setup(null);
    await expect(service.getDisabled('clinic-1')).resolves.toEqual([]);
  });

  it('ignores stored values that are not a known game', async () => {
    const { service } = setup(['sudoku', 'chess', 'xo']);
    await expect(service.getDisabled('clinic-1')).resolves.toEqual(['sudoku', 'xo']);
  });

  it('saves the switched-off games in the page order and records the change', async () => {
    const { service, prisma, audit } = setup([]);
    const result = await service.setDisabled(actor, ['game2048', 'xo', 'game2048' as never].filter((k, i, a) => a.indexOf(k) === i) as never);
    expect(result).toEqual({ disabled: ['xo', 'game2048'] });
    expect(prisma.clinic.update).toHaveBeenCalledWith({
      where: { id: 'clinic-1' },
      data: { breakGamesOff: ['xo', 'game2048'] },
    });
    expect(audit.record).toHaveBeenCalledWith(actor, 'update', 'clinics', 'clinic-1');
  });

  it('turns every game on when the list is empty', async () => {
    const { service, prisma } = setup(['xo']);
    await expect(service.setDisabled(actor, [])).resolves.toEqual({ disabled: [] });
    expect(prisma.clinic.update).toHaveBeenCalledWith({ where: { id: 'clinic-1' }, data: { breakGamesOff: [] } });
  });
});
