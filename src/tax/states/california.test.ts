import { describe, expect, it } from 'vitest';
import { calculateTax } from '../calculate';
import { normalizeInput } from '../input';
import { makeInput } from '../testUtils';

// California standard deduction: 2025 $5,706 single / $11,412 joint (2025 FTB 540 booklet);
// 2024 $5,540 single / $11,080 joint (2024 booklet). Wages are chosen so taxable income is a round number.
const CA_STD_SINGLE_2025 = 5_706;
const CA_STD_JOINT_2025 = 11_412;
const CA_STD_JOINT_2024 = 11_080;

const caTax = (overrides: Parameters<typeof makeInput>[0]) =>
  calculateTax(makeInput({ state: 'CA', taxYear: 2025, ...overrides })).state!.tax;

describe('California tax computation', () => {
  it('matches the FTB worked example for 2025 (joint, $125,000 taxable -> $4,768.10)', () => {
    expect(caTax({ filingStatus: 'mfj', wages: 125_000 + CA_STD_JOINT_2025 })).toBeCloseTo(4768.1, 2);
  });

  it('matches the FTB worked example for 2024 (joint, $125,000 taxable -> $4,920.48)', () => {
    expect(caTax({ taxYear: 2024, filingStatus: 'mfj', wages: 125_000 + CA_STD_JOINT_2024 })).toBeCloseTo(4920.48, 2);
  });

  it('applies Schedule X to a single filer ($100,000 taxable: 3,201.97 + 9.3% over 72,724)', () => {
    expect(caTax({ wages: 100_000 + CA_STD_SINGLE_2025 })).toBeCloseTo(3201.97 + 0.093 * (100_000 - 72_724), 2);
  });

  it.each([
    ['2025 Schedule Y at its top bracket', 2025, 'mfj', 1_485_906, CA_STD_JOINT_2025, 144_439.65 + 0.01 * 485_906],
    ['2024 Schedule Z at its top bracket', 2024, 'hoh', 980_987, CA_STD_JOINT_2024, 94_633.85],
  ] as const)(
    'agrees with the published base amount: %s',
    (_name, taxYear, filingStatus, taxable, deduction, expected) => {
      expect(caTax({ taxYear, filingStatus, wages: taxable + deduction })).toBeCloseTo(expected, 1);
    },
  );

  it('adds the 1% Behavioral Health Services Tax above $1,000,000 of taxable income', () => {
    const taxable = 1_200_000;
    const schedule = 72_219.84 + 0.123 * (taxable - 742_953);
    const result = calculateTax(makeInput({ state: 'CA', taxYear: 2025, wages: taxable + CA_STD_SINGLE_2025 }));
    // The schedule's base amounts are rounded to the cent, so allow a few cents over the whole sum.
    expect(result.state!.tax).toBeCloseTo(schedule + 0.01 * 200_000, 1);
    expect(result.state!.surcharges.find((s) => s.key === 'behavioralHealth')!.applies).toBe(true);
  });

  it('adds no surtax at exactly $1,000,000 of taxable income', () => {
    const result = calculateTax(makeInput({ state: 'CA', taxYear: 2025, wages: 1_000_000 + CA_STD_SINGLE_2025 }));
    expect(result.state!.surcharges.find((s) => s.key === 'behavioralHealth')!.amount).toBe(0);
  });

  it('uses the newest published tables for a later year and reports which year it used', () => {
    const result = calculateTax(makeInput({ state: 'CA', taxYear: 2026, wages: 100_000 }));
    expect(result.stateTablesYear).toBe(2025);
  });

  it('uses the oldest published tables for an earlier year', () => {
    const result = calculateTax(makeInput({ state: 'CA', taxYear: 2021, wages: 100_000 }));
    expect(result.stateTablesYear).toBe(2024);
  });
});

describe('California treatment of interest', () => {
  const base = { wages: 250_000 };

  it('exempts Treasury interest from state tax but not federal tax', () => {
    const without = calculateTax(makeInput({ state: 'CA', taxYear: 2025, ...base }));
    const withTreasury = calculateTax(makeInput({ state: 'CA', taxYear: 2025, ...base, treasuryInterest: 50_000 }));
    expect(withTreasury.state!.tax).toBe(without.state!.tax);
    expect(withTreasury.federal.tax).toBeGreaterThan(without.federal.tax);
  });

  it('exempts in-state municipal interest from state and federal tax', () => {
    const without = calculateTax(makeInput({ state: 'CA', taxYear: 2025, ...base }));
    const withMuni = calculateTax(makeInput({ state: 'CA', taxYear: 2025, ...base, inStateMuniInterest: 50_000 }));
    expect(withMuni.totalTax).toBe(without.totalTax);
  });

  it('taxes out-of-state municipal interest in California but not federally', () => {
    const without = calculateTax(makeInput({ state: 'CA', taxYear: 2025, ...base }));
    const withMuni = calculateTax(makeInput({ state: 'CA', taxYear: 2025, ...base, outOfStateMuniInterest: 50_000 }));
    expect(withMuni.federal.tax).toBe(without.federal.tax);
    expect(withMuni.state!.tax).toBeCloseTo(without.state!.tax + 0.093 * 50_000, 2);
  });

  it('taxes ordinary interest in both jurisdictions', () => {
    const without = calculateTax(makeInput({ state: 'CA', taxYear: 2025, ...base }));
    const withInterest = calculateTax(makeInput({ state: 'CA', taxYear: 2025, ...base, interest: 50_000 }));
    expect(withInterest.state!.tax).toBeGreaterThan(without.state!.tax);
    expect(withInterest.federal.tax).toBeGreaterThan(without.federal.tax);
  });

  it('taxes long-term gains as ordinary income', () => {
    const without = calculateTax(makeInput({ state: 'CA', taxYear: 2025, ...base }));
    const withGain = calculateTax(makeInput({ state: 'CA', taxYear: 2025, ...base, longTermGains: 50_000 }));
    expect(withGain.state!.tax).toBeCloseTo(without.state!.tax + 0.093 * 50_000, 2);
  });
});

describe('no state selected', () => {
  it('computes no state tax and a total equal to federal tax', () => {
    const result = calculateTax(makeInput({ state: null, wages: 250_000 }));
    expect(result.state).toBeNull();
    expect(result.stateTablesYear).toBeNull();
    expect(result.totalTax).toBe(result.federal.tax);
  });

  it('normalizeInput resets an unknown state to none and keeps a known one', () => {
    expect(normalizeInput(makeInput({ state: 'ZZ' as never })).state).toBeNull();
    expect(normalizeInput(makeInput({ state: 'CA' })).state).toBe('CA');
    expect(normalizeInput(makeInput({ state: 'toString' as never })).state).toBeNull();
  });
});
