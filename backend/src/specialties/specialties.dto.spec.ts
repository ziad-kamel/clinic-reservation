import { validate } from 'class-validator';
import { SpecialtyDto } from './dto/specialty.dto';

function build(overrides: Partial<SpecialtyDto>): SpecialtyDto {
  return Object.assign(new SpecialtyDto(), { nameAr: 'طب الأطفال', nameEn: 'Pediatrics', ...overrides });
}

describe('SpecialtyDto validation', () => {
  it('accepts names in Arabic and English', async () => {
    expect(await validate(build({}))).toHaveLength(0);
  });

  it('requires both names', async () => {
    expect((await validate(build({ nameEn: '' }))).length).toBeGreaterThan(0);
    expect((await validate(build({ nameAr: 'x' }))).length).toBeGreaterThan(0);
  });

  it('limits name length to 120 characters', async () => {
    expect(await validate(build({ nameEn: 'a'.repeat(120) }))).toHaveLength(0);
    expect((await validate(build({ nameEn: 'a'.repeat(121) }))).length).toBeGreaterThan(0);
  });
});
