import { validate } from 'class-validator';
import { AssignSpecialtyDto } from './dto/assign-specialty.dto';
import { UpdateDoctorProfileDto } from './dto/doctor-profile.dto';

function profile(price: number, slotMinutes: number): UpdateDoctorProfileDto {
  return Object.assign(new UpdateDoctorProfileDto(), { price, slotMinutes });
}

describe('doctor profile validation', () => {
  it.each([0.01, 150, 99999999.99])('accepts price %p', async (price) => {
    expect(await validate(profile(price, 15))).toHaveLength(0);
  });

  it.each([0, -50, 12.345, 100000000, Number.NaN])(
    'refuses price %p (must be positive, two decimals at most)',
    async (price) => {
      expect((await validate(profile(price, 15))).length).toBeGreaterThan(0);
    },
  );

  it.each([5, 15, 120])('accepts slot length %p minutes', async (slotMinutes) => {
    expect(await validate(profile(100, slotMinutes))).toHaveLength(0);
  });

  it.each([4, 121, 15.5])('refuses slot length %p minutes', async (slotMinutes) => {
    expect((await validate(profile(100, slotMinutes))).length).toBeGreaterThan(0);
  });
});

describe('assign specialty validation', () => {
  it('accepts a specialty id, and null to clear it', async () => {
    const uuid = Object.assign(new AssignSpecialtyDto(), {
      specialtyId: '3f1c2a7e-5b8d-4c9e-8a1f-2d3e4f5a6b7c',
    });
    const cleared = Object.assign(new AssignSpecialtyDto(), { specialtyId: null });
    expect(await validate(uuid)).toHaveLength(0);
    expect(await validate(cleared)).toHaveLength(0);
  });

  it('refuses something that is not a UUID or null', async () => {
    const text = Object.assign(new AssignSpecialtyDto(), { specialtyId: 'dermatology' });
    expect((await validate(text)).length).toBeGreaterThan(0);
  });
});

describe('consultation price validation (D-205, D-378)', () => {
  function withConsultation(consultationPrice: unknown): UpdateDoctorProfileDto {
    return Object.assign(new UpdateDoctorProfileDto(), {
      price: 100,
      slotMinutes: 15,
      consultationPrice,
    });
  }

  it.each([undefined, null, 0, 0.01, 250])(
    'accepts consultation price %p (0 is a free consultation)',
    async (consultationPrice) => {
      expect(await validate(withConsultation(consultationPrice))).toHaveLength(0);
    },
  );

  it.each([-5, -0.01, 12.345])('refuses consultation price %p', async (consultationPrice) => {
    expect((await validate(withConsultation(consultationPrice))).length).toBeGreaterThan(0);
  });

  it('still refuses a visit price of 0 (only the consultation may be free)', async () => {
    expect(await validate(profile(0, 15))).not.toHaveLength(0);
  });
});
