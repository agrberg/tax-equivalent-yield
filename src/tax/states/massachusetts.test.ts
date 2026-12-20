import { describe, expect, it } from 'vitest';
import { calculateTax } from '../calculate';
import { makeInput } from '../testUtils';

const maResult = (overrides: Parameters<typeof makeInput>[0]) =>
  calculateTax(makeInput({ state: 'MA', taxYear: 2025, ...overrides })).state!;
const maTax = (overrides: Parameters<typeof makeInput>[0]) => maResult(overrides).tax;

describe('Massachusetts tax computation', () => {
  it.each([
    ['single', 4_400],
    ['mfs', 4_400],
    ['hoh', 6_800],
    ['mfj', 8_800],
  ] as const)('charges a flat 5%% after the %s personal exemption', (filingStatus, exemption) => {
    expect(maTax({ filingStatus, wages: 100_000 })).toBeCloseTo(0.05 * (100_000 - exemption), 2);
  });

  it('uses the same exemption and rate in 2024 and 2026', () => {
    expect(maTax({ taxYear: 2024, wages: 100_000 })).toBeCloseTo(0.05 * 95_600, 2);
    expect(maTax({ taxYear: 2026, wages: 100_000 })).toBeCloseTo(0.05 * 95_600, 2);
  });

  it('exempts Treasury and Massachusetts municipal interest, and taxes other states municipal interest', () => {
    const base = maTax({ wages: 100_000 });
    expect(maTax({ wages: 100_000, treasuryInterest: 20_000 })).toBe(base);
    expect(maTax({ wages: 100_000, inStateMuniInterest: 20_000 })).toBe(base);
    expect(maTax({ wages: 100_000, outOfStateMuniInterest: 20_000 })).toBeCloseTo(base + 0.05 * 20_000, 2);
  });
});

describe('Massachusetts 4% surtax', () => {
  const surtax = (overrides: Parameters<typeof makeInput>[0]) => maResult(overrides).surcharges[0].amount;

  it.each([
    [2024, 1_053_750],
    [2025, 1_083_150],
    [2026, 1_107_750],
  ] as const)('applies only to taxable income over the %i threshold of $%i', (taxYear, threshold) => {
    expect(surtax({ taxYear, wages: threshold + 4_400 })).toBe(0);
    expect(surtax({ taxYear, wages: threshold + 4_400 + 100_000 })).toBeCloseTo(4_000, 2);
  });

  it('uses one threshold for every filing status, measured on taxable income after the exemption', () => {
    expect(surtax({ filingStatus: 'mfj', wages: 1_083_150 + 8_800 + 50_000 })).toBeCloseTo(2_000, 2);
    expect(surtax({ filingStatus: 'mfj', wages: 1_083_150 + 4_400 + 50_000 })).toBeCloseTo(0.04 * (50_000 - 4_400), 2);
  });

  it('does not tax exempt interest, so a Treasury or in-state municipal holding adds no surtax', () => {
    const wages = 1_083_150 + 4_400;
    expect(surtax({ wages, treasuryInterest: 500_000 })).toBe(0);
    expect(surtax({ wages, inStateMuniInterest: 500_000 })).toBe(0);
    expect(surtax({ wages, outOfStateMuniInterest: 100_000 })).toBeCloseTo(4_000, 2);
  });
});
