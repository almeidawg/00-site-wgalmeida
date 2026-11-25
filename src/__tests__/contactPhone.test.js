import { describe, expect, it } from 'vitest';
import { formatContactPhone, isValidContactPhone, isValidEstimateArea } from '@/utils/contactPhone';

describe('contact phone and estimate input', () => {
  it.each(['+55 11 99999-9999', '+1 202 555 0123', '+34 612 345 678', '+33 6 12 34 56 78', '+86 138 0013 8000'])('preserves full international number: %s', input => {
    const result = formatContactPhone(input);
    expect(result).toBe('+' + input.replace(/\D/g, ''));
    expect(isValidContactPhone(result)).toBe(true);
  });
  it('keeps Brazilian national formatting', () => {
    expect(formatContactPhone('11999999999')).toBe('(11) 99999-9999');
    expect(isValidContactPhone('(11) 99999-9999')).toBe(true);
  });
  it.each(['', '+', '+012345678', '1234', '+1234567890123456'])('rejects invalid phone %s', input => expect(isValidContactPhone(input)).toBe(false));
  it.each(['', '0', '-1', 'NaN', 'Infinity', '1000001'])('rejects invalid area %s', input => expect(isValidEstimateArea(input)).toBe(false));
  it.each(['0.5', '10', '120.5'])('accepts positive area %s', input => expect(isValidEstimateArea(input)).toBe(true));
});
