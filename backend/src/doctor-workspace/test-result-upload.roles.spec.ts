import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../auth/auth.constants';
import { DoctorWorkspaceController } from './doctor-workspace.controller';
import { TestResultsController } from '../staff/test-results/test-results.controller';

// Card 11.4 (D-216, D-224): upload is for doctors only. Staff keep viewing results.
describe('test result roles (card 11.4)', () => {
  const reflector = new Reflector();

  it('the upload route is open to doctors only', () => {
    const roles = reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      DoctorWorkspaceController.prototype.uploadTestResult,
      DoctorWorkspaceController,
    ]);
    expect(roles).toEqual(['doctor']);
  });

  it('the staff controller has no upload route, so staff cannot upload', () => {
    expect(Object.getOwnPropertyNames(TestResultsController.prototype)).not.toContain('upload');
  });

  it('staff can still view the list and open a result', () => {
    const roles = reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      TestResultsController.prototype.list,
      TestResultsController,
    ]);
    expect(roles).toEqual(['staff']);
    expect(Object.getOwnPropertyNames(TestResultsController.prototype)).toEqual(
      expect.arrayContaining(['list', 'signedUrl']),
    );
  });
});
