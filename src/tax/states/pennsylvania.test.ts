import { describe, expect, it } from 'vitest';
import { calculateTax } from '../calculate';
import { makeInput } from '../testUtils';

const paTax = (overrides: Parameters<typeof makeInput>[0]) =>
  calculateTax(makeInput({ state: 'PA', taxYear: 2025, ...overrides })).state!.tax;

describe('Pennsylvania tax computation', () => {
  it('charges 3.07% of all income with no deduction or exemption', () => {
    expect(paTax({ wages: 100_000 })).toBeCloseTo(0.0307 * 100_000, 2);
    expect(paTax({ taxYear: 2024, filingStatus: 'mfj', wages: 100_000 })).toBeCloseTo(0.0307 * 100_000, 2);
  });

  it('exempts Treasury and Pennsylvania municipal interest, and taxes other states municipal interest', () => {
    const base = paTax({ wages: 100_000 });
    expect(paTax({ wages: 100_000, treasuryInterest: 20_000 })).toBe(base);
    expect(paTax({ wages: 100_000, inStateMuniInterest: 20_000 })).toBe(base);
    expect(paTax({ wages: 100_000, outOfStateMuniInterest: 20_000 })).toBeCloseTo(base + 0.0307 * 20_000, 2);
  });

  it('taxes ordinary interest at the flat rate', () => {
    expect(paTax({ wages: 100_000, interest: 20_000 })).toBeCloseTo(0.0307 * 120_000, 2);
  });
});
