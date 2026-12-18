import { describe, expect, it } from 'vitest';
import { calculateTax } from '../calculate';
import { makeInput } from '../testUtils';

const mnResult = (overrides: Parameters<typeof makeInput>[0]) =>
  calculateTax(makeInput({ state: 'MN', taxYear: 2025, ...overrides })).state!;
const mnTax = (overrides: Parameters<typeof makeInput>[0]) => mnResult(overrides).tax;

describe('Minnesota tax computation', () => {
  // The M1 instructions print the base tax at each bracket: $1,742.50, $6,803.06, and $13,996.80 for a single filer in 2025.
  it('matches the printed base amounts for a single filer in 2025', () => {
    expect(mnTax({ wages: 32_570 + 14_950 })).toBeCloseTo(1_742.5, 1);
    expect(mnTax({ wages: 106_990 + 14_950 })).toBeCloseTo(6_803.06, 1);
    expect(mnTax({ wages: 198_630 + 14_950 })).toBeCloseTo(13_996.8, 1);
  });

  it('matches the printed base amounts for a joint filer in 2024', () => {
    expect(mnTax({ taxYear: 2024, filingStatus: 'mfj', wages: 46_330 + 29_150 })).toBeCloseTo(2_478.66, 1);
    expect(mnTax({ taxYear: 2024, filingStatus: 'mfj', wages: 184_040 + 29_150 })).toBeCloseTo(11_842.94, 1);
  });

  it('keeps the full standard deduction at AGI $238,950 and reduces it by 3% of the excess above', () => {
    const full = mnResult({ wages: 238_950 });
    expect(full.deduction).toBe(14_950);
    expect(mnResult({ wages: 300_000 }).deduction).toBeCloseTo(14_950 - 0.03 * (300_000 - 238_950), 2);
  });

  it('adds 10% of AGI over $330,300 and stops at an 80% reduction', () => {
    const shallowMax = 0.03 * (330_300 - 238_950);
    expect(mnResult({ wages: 400_000 }).deduction).toBeCloseTo(14_950 - shallowMax - 0.1 * (400_000 - 330_300), 2);
    expect(mnResult({ wages: 500_000 }).deduction).toBeCloseTo(0.2 * 14_950, 2);
    expect(mnResult({ wages: 2_000_000 }).deduction).toBeCloseTo(0.2 * 14_950, 2);
  });

  it('halves the phase-out amounts for married filing separately', () => {
    expect(mnResult({ filingStatus: 'mfs', wages: 119_475 }).deduction).toBe(14_950);
    expect(mnResult({ filingStatus: 'mfs', wages: 150_000 }).deduction).toBeCloseTo(
      14_950 - 0.03 * (150_000 - 119_475),
      2,
    );
  });

  it('does not phase out the deduction for municipal interest, which is not in federal AGI', () => {
    expect(mnResult({ wages: 100_000, inStateMuniInterest: 500_000 }).deduction).toBe(14_950);
  });

  it('charges the 1% net investment income tax on net investment income over $1,000,000 only', () => {
    expect(mnResult({ interest: 1_500_000 }).surcharges[0].amount).toBeCloseTo(5_000, 2);
    expect(mnResult({ interest: 1_000_000 }).surcharges[0].amount).toBe(0);
    expect(mnResult({ wages: 2_000_000 }).surcharges[0].amount).toBe(0);
  });

  it('exempts Treasury and Minnesota municipal interest, and taxes other states municipal interest', () => {
    const base = mnTax({ wages: 100_000 });
    expect(mnTax({ wages: 100_000, treasuryInterest: 20_000 })).toBe(base);
    expect(mnTax({ wages: 100_000, inStateMuniInterest: 20_000 })).toBe(base);
    expect(mnTax({ wages: 100_000, outOfStateMuniInterest: 20_000 })).toBeGreaterThan(base);
  });
});
