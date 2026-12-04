import { ROLES_KEY } from '../auth/auth.constants';
import { LabStaffController, MeLabController, StaffLabController } from './lab.controller';

// Card 12.3: only the lab role can read the booked-tests list. The route guard reads these roles.
describe('lab routes', () => {
  it('lets only the lab role read the booked-tests list', () => {
    expect(Reflect.getMetadata(ROLES_KEY, LabStaffController)).toEqual(['lab']);
  });

  it('keeps the front desk booking on the staff role and the patient booking on the patient side', () => {
    expect(Reflect.getMetadata(ROLES_KEY, StaffLabController)).toEqual(['staff']);
    expect(Reflect.getMetadata(ROLES_KEY, MeLabController)).toBeUndefined();
  });
});
