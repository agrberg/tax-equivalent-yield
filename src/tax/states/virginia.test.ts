import { describe, expect, it } from 'vitest';
import { calculateTax } from '../calculate';
import { makeInput } from '../testUtils';

const vaTax = (overrides: Parameters<typeof makeInput>[0]) =>
  calculateTax(makeInput({ state: 'VA', ...overrides })).state!.tax;

describe('Virginia tax computation', () => {
  // The Form 760 instructions print this example: taxable income $90,000 gives $720 + 0.0575 x $73,000 = $4,917.50.
  it.each([
    [2025, 8_750],
    [2024, 8_500],
  ] as const)('matches the printed $90,000 example in %i', (taxYear, standardDeduction) => {
    expect(vaTax({ taxYear, wages: 90_000 + standardDeduction + 930 })).toBeCloseTo(4_917.5, 2);
  });

  it('uses one schedule for every filing status, with the joint deduction and two exemptions', () => {
    expect(vaTax({ filingStatus: 'mfj', taxYear: 2025, wages: 90_000 + 17_500 + 1_860 })).toBeCloseTo(4_917.5, 2);
    expect(vaTax({ filingStatus: 'hoh', taxYear: 2025, wages: 90_000 + 8_750 + 930 })).toBeCloseTo(4_917.5, 2);
  });

  it('exempts Treasury and Virginia municipal interest, and taxes other states municipal interest', () => {
    const base = vaTax({ taxYear: 2025, wages: 100_000 });
    expect(vaTax({ taxYear: 2025, wages: 100_000, treasuryInterest: 20_000 })).toBe(base);
    expect(vaTax({ taxYear: 2025, wages: 100_000, inStateMuniInterest: 20_000 })).toBe(base);
    expect(vaTax({ taxYear: 2025, wages: 100_000, outOfStateMuniInterest: 20_000 })).toBeCloseTo(
      base + 0.0575 * 20_000,
      2,
    );
  });
});
