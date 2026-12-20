import { describe, expect, it } from 'vitest';
import { calculateTax } from '../calculate';
import { normalizeInput } from '../input';
import { makeInput } from '../testUtils';

const localTax = (overrides: Parameters<typeof makeInput>[0]) =>
  calculateTax(makeInput({ taxYear: 2025, wages: 100_000, localRate: 0.0374, ...overrides })).local?.tax ?? 0;

describe('typed local tax rate', () => {
  it('taxes interest at the typed rate, with no state selected', () => {
    expect(localTax({ interest: 10_000 })).toBeCloseTo(374, 2);
  });

  it('does not tax dividends or capital gains', () => {
    expect(localTax({ nonQualifiedDividends: 5_000, qualifiedDividends: 5_000 })).toBe(0);
    expect(localTax({ shortTermGains: 5_000, longTermGains: 5_000 })).toBe(0);
    expect(localTax({ longTermGains: -5_000 })).toBe(0);
  });

  it('does not tax wages', () => {
    expect(localTax({ wages: 500_000 })).toBe(0);
  });

  it('does not tax Treasury or in-state municipal interest', () => {
    expect(localTax({ treasuryInterest: 10_000 })).toBe(0);
    expect(localTax({ inStateMuniInterest: 10_000 })).toBe(0);
  });

  it('taxes out-of-state municipal interest', () => {
    expect(localTax({ outOfStateMuniInterest: 10_000 })).toBeCloseTo(374, 2);
  });

  it('adds to the tax of a chosen locality', () => {
    const chosen = { state: 'MD', locality: 'montgomery', interest: 10_000 } as const;
    const withoutTyped = localTax({ ...chosen, localRate: 0 });
    expect(withoutTyped).toBeGreaterThan(0);
    expect(localTax(chosen)).toBeCloseTo(withoutTyped + 374, 2);
  });

  it('adds nothing when the rate is zero and no locality is chosen', () => {
    expect(calculateTax(makeInput({ taxYear: 2025, interest: 10_000, localRate: 0 })).local).toBeNull();
  });

  it('is sanitized to a rate between 0 and 20%', () => {
    expect(normalizeInput(makeInput({ localRate: -0.01 })).localRate).toBe(0);
    expect(normalizeInput(makeInput({ localRate: Number.NaN })).localRate).toBe(0);
    expect(normalizeInput(makeInput({ localRate: 0.5 })).localRate).toBe(0.2);
    expect(normalizeInput(makeInput({ localRate: 0.0374 })).localRate).toBe(0.0374);
    expect(normalizeInput({ ...makeInput(), localRate: undefined } as never).localRate).toBe(0);
  });
});
