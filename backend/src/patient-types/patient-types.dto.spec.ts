import { validate } from 'class-validator';
import { CreatePatientTypeDto, UpdatePatientTypeDto } from './dto/patient-type.dto';

function build(overrides: Partial<CreatePatientTypeDto>): CreatePatientTypeDto {
  return Object.assign(new CreatePatientTypeDto(), {
    code: 'company',
    nameAr: 'شركات',
    nameEn: 'Company',
    discountPercent: 10,
    ...overrides,
  });
}

describe('patient type discount validation', () => {
  it.each([0, 0.5, 10, 99.99, 100])('accepts %p%', async (discountPercent) => {
    expect(await validate(build({ discountPercent }))).toHaveLength(0);
  });

  it.each([-1, 100.01, 150, 12.345, Number.NaN, Number.POSITIVE_INFINITY])('refuses %p', async (discountPercent) => {
    expect((await validate(build({ discountPercent }))).length).toBeGreaterThan(0);
  });

  it('applies the same rule on update', async () => {
    const ok = Object.assign(new UpdatePatientTypeDto(), { nameAr: 'شركات', nameEn: 'Company', discountPercent: 100 });
    const bad = Object.assign(new UpdatePatientTypeDto(), { nameAr: 'شركات', nameEn: 'Company', discountPercent: 101 });
    expect(await validate(ok)).toHaveLength(0);
    expect((await validate(bad)).length).toBeGreaterThan(0);
  });
});

describe('patient type code validation', () => {
  it.each(['company', 'business_plus', 'normal2'])('accepts %p', async (code) => {
    expect(await validate(build({ code }))).toHaveLength(0);
  });

  it.each(['Company', '1st', 'a', 'has space', 'dash-type'])('refuses %p', async (code) => {
    expect((await validate(build({ code }))).length).toBeGreaterThan(0);
  });

  it('accepts the organization name flag, and refuses a value that is not true or false', async () => {
    expect(await validate(build({ requiresOrganizationName: true }))).toHaveLength(0);
    expect(await validate(build({ requiresOrganizationName: false }))).toHaveLength(0);
    expect((await validate(build({ requiresOrganizationName: 'yes' as unknown as boolean }))).length).toBeGreaterThan(0);
  });
});
