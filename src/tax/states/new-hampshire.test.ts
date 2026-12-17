import { describe, expect, it } from 'vitest';
import { calculateTax } from '../calculate';
import { makeInput } from '../testUtils';

const nhResult = (overrides: Parameters<typeof makeInput>[0]) =>
  calculateTax(makeInput({ state: 'NH', taxYear: 2024, wages: 100_000, ...overrides })).state!;
const nhTax = (overrides: Parameters<typeof makeInput>[0]) => nhResult(overrides).tax;

describe('New Hampshire interest and dividends tax', () => {
  it.each([
    [2019, 0.05],
    [2022, 0.05],
    [2023, 0.04],
    [2024, 0.03],
  ] as const)('charges the %i rate of %f on interest above the $2,400 exemption', (taxYear, rate) => {
    expect(nhTax({ taxYear, interest: 10_000 })).toBeCloseTo(rate * (10_000 - 2_400), 2);
  });

  it('has no tax from 2025', () => {
    expect(nhTax({ taxYear: 2025, interest: 100_000 })).toBe(0);
    expect(nhTax({ taxYear: 2026, interest: 100_000 })).toBe(0);
  });

  it('doubles the exemption on a joint return', () => {
    expect(nhTax({ filingStatus: 'mfj', interest: 10_000 })).toBeCloseTo(0.03 * (10_000 - 4_800), 2);
  });

  it('charges nothing while interest is under the exemption', () => {
    expect(nhTax({ interest: 2_400 })).toBe(0);
    expect(nhTax({ interest: 2_401 })).toBeCloseTo(0.03, 2);
  });

  it('taxes dividends with interest, and does not tax wages, retirement income, or gains', () => {
    expect(nhTax({ wages: 500_000 })).toBe(0);
    expect(nhTax({ retirementIncome: 80_000 })).toBe(0);
    expect(nhTax({ shortTermGains: 50_000, longTermGains: 50_000 })).toBe(0);
    expect(nhTax({ interest: 5_000, nonQualifiedDividends: 5_000 })).toBeCloseTo(0.03 * (10_000 - 2_400), 2);
    expect(nhTax({ qualifiedDividends: 10_000 })).toBeCloseTo(0.03 * (10_000 - 2_400), 2);
  });

  it('exempts Treasury and New Hampshire municipal interest, and taxes other states municipal interest', () => {
    const base = nhTax({ interest: 10_000 });
    expect(nhTax({ interest: 10_000, treasuryInterest: 20_000 })).toBe(base);
    expect(nhTax({ interest: 10_000, inStateMuniInterest: 20_000 })).toBe(base);
    expect(nhTax({ interest: 10_000, outOfStateMuniInterest: 20_000 })).toBeCloseTo(base + 0.03 * 20_000, 2);
  });
});
