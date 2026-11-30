import { normalizeEgyptianMobile } from './phone';

describe('Egyptian mobile normalisation', () => {
  it.each([
    '01001234567',
    '+201001234567',
    '201001234567',
    '00201001234567',
    '010 0123 4567',
    '(010) 012-34567',
  ])('accepts %p and stores it as +20 followed by the 10 digits', (input) => {
    expect(normalizeEgyptianMobile(input)).toBe('+201001234567');
  });

  it.each(['01301234567', '0100123456', '0100123456789', '+4401001234567', 'abc', '', '02123456789'])(
    'refuses %p',
    (input) => {
      expect(normalizeEgyptianMobile(input)).toBeNull();
    },
  );

  it('accepts all four valid second digits (0, 1, 2, 5)', () => {
    for (const second of ['0', '1', '2', '5']) {
      expect(normalizeEgyptianMobile(`010${second}1234567`)).not.toBeNull();
    }
  });
});
