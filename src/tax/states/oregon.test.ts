import { describe, expect, it } from 'vitest';
import { calculateTax } from '../calculate';
import { makeInput } from '../testUtils';
import { federalTaxSubtractionLimit } from './oregon';

const orTax = (overrides: Parameters<typeof makeInput>[0]) =>
  calculateTax(makeInput({ state: 'OR', taxYear: 2025, ...overrides })).state!.tax;

// The printed schedules round each base amount to whole dollars, so a continuous computation can differ by $1.
const withinPrintedRounding = (actual: number, printed: number) =>
  expect(Math.abs(actual - printed)).toBeLessThanOrEqual(1);

describe('Oregon federal tax subtraction table', () => {
  it.each([
    [2025, 'single', 124_999, 8_500],
    [2025, 'single', 125_000, 6_800],
    [2025, 'single', 144_999, 1_700],
    [2025, 'single', 145_000, 0],
    [2025, 'mfj', 249_999, 8_500],
    [2025, 'mfj', 250_000, 6_800],
    [2025, 'mfj', 289_999, 1_700],
    [2025, 'mfj', 290_000, 0],
    [2025, 'mfs', 129_999, 3_400],
    [2025, 'mfs', 130_000, 2_550],
    [2024, 'single', 125_000, 6_600],
    [2024, 'hoh', 290_000, 0],
  ] as const)('%i %s at AGI %i allows up to $%i', (year, filingStatus, agi, expected) => {
    expect(federalTaxSubtractionLimit(year, filingStatus, agi)).toBe(expected);
  });
});

describe('Oregon tax computation', () => {
  it('matches the printed 9.9% base amounts for a single filer and a joint filer in 2025', () => {
    // AGI of $150,000 single: no federal tax subtraction, no exemption credit, taxable income $150,000 - $2,835.
    withinPrintedRounding(orTax({ wages: 150_000 }), 10_627 + 0.099 * (150_000 - 2_835 - 125_000));
    // AGI of $300,000 joint: no subtraction, no credit, taxable income $300,000 - $5,670.
    withinPrintedRounding(orTax({ filingStatus: 'mfj', wages: 300_000 }), 21_256 + 0.099 * (300_000 - 5_670 - 250_000));
  });

  it('subtracts the standard deduction and the full $8,500 of federal tax at AGI $100,000, then the $256 credit', () => {
    const taxable = 100_000 - 2_835 - 8_500;
    expect(orTax({ wages: 100_000 })).toBeCloseTo(661.25 + 0.0875 * (taxable - 11_100) - 256, 2);
  });

  it('never lets the exemption credit take state tax below zero', () => {
    expect(orTax({ wages: 0 })).toBe(0);
    expect(orTax({ wages: 5_000 })).toBe(0);
    expect(orTax({ filingStatus: 'mfj', wages: 10_000 })).toBe(0);
  });

  it('loses the $256 exemption credit once single AGI is over $100,000', () => {
    expect(orTax({ wages: 100_001 }) - orTax({ wages: 100_000 })).toBeCloseTo(256 + 0.0875, 1);
  });

  it('keeps the credit for a joint filer until AGI is over $200,000, with two exemptions', () => {
    expect(orTax({ filingStatus: 'mfj', wages: 200_001 }) - orTax({ filingStatus: 'mfj', wages: 200_000 })).toBeCloseTo(
      512 + 0.0875,
      1,
    );
  });

  it('cuts the subtraction by $1,700 at single AGI $125,000', () => {
    expect(orTax({ wages: 125_000 }) - orTax({ wages: 124_999 })).toBeCloseTo(0.0875 * 1_701, 0);
  });

  it('limits the subtraction to the federal tax actually owed', () => {
    // Wages of $20,000 owe far less than $8,500 of federal tax, so taxable income is wages less deduction and federal tax.
    const federal = calculateTax(makeInput({ taxYear: 2025, wages: 20_000 })).federal.ordinaryTax;
    expect(federal).toBeLessThan(8_500);
    const taxable = 20_000 - 2_835 - federal;
    expect(orTax({ wages: 20_000 })).toBeCloseTo(661.25 + 0.0875 * (taxable - 11_100) - 256, 1);
  });

  it('exempts Treasury and Oregon municipal interest, and taxes other states municipal interest', () => {
    const base = orTax({ wages: 150_000 });
    expect(orTax({ wages: 150_000, inStateMuniInterest: 20_000 })).toBe(base);
    expect(orTax({ wages: 150_000, outOfStateMuniInterest: 20_000 })).toBeCloseTo(base + 0.099 * 20_000, 2);
  });

  it('does not tax Treasury interest, though it raises federal AGI and federal tax', () => {
    const withTreasury = orTax({ wages: 150_000, treasuryInterest: 20_000 });
    expect(withTreasury).toBeLessThanOrEqual(orTax({ wages: 150_000 }));
  });
});
