import { describe, expect, it } from 'vitest';
import { calculateTax } from '../calculate';
import { normalizeInput } from '../input';
import { makeInput } from '../testUtils';

// NY standard deduction is $8,000 single / $16,050 joint in 2024 and 2025 (IT-201-I). Wages are set so
// NY AGI is a round number and taxable income is AGI less the deduction.
const NY_STD_SINGLE = 8_000;
const nyTax = (overrides: Parameters<typeof makeInput>[0]) =>
  calculateTax(makeInput({ state: 'NY', taxYear: 2025, ...overrides })).state!.tax;

describe('New York State tax', () => {
  it('uses the rate schedule below the recapture range (AGI $100,000, TI $92,000)', () => {
    expect(nyTax({ wages: 100_000 })).toBeCloseTo(4_271 + 0.06 * (92_000 - 80_650), 0);
  });

  it('recaptures part of the lower-bracket benefit between AGI $107,650 and $157,650 (AGI $150,000 -> $8,433)', () => {
    expect(nyTax({ wages: 150_000 })).toBeCloseTo(8_433, 0);
  });

  it('charges the flat 6% on all taxable income once AGI is $157,650 or more', () => {
    expect(nyTax({ wages: 157_650 })).toBeCloseTo(0.06 * (157_650 - NY_STD_SINGLE), 0);
  });

  it('recaptures into the 6.85% bracket (AGI $500,000 -> $33,702, flat 6.85%)', () => {
    expect(nyTax({ wages: 500_000 })).toBeCloseTo(0.0685 * (500_000 - NY_STD_SINGLE), 0);
  });

  it('charges a flat 9.65% on all taxable income at AGI $2,000,000', () => {
    expect(nyTax({ wages: 2_000_000 })).toBeCloseTo(0.0965 * (2_000_000 - NY_STD_SINGLE), 0);
  });

  it('charges a joint filer the flat 5.5% once AGI passes $157,650 with taxable income in the 5.5% bracket', () => {
    expect(nyTax({ filingStatus: 'mfj', wages: 170_000 })).toBeCloseTo(0.055 * (170_000 - 16_050), 0);
  });

  // With AGI at least $50,000 past a bracket floor, the whole taxable income is taxed at that bracket rate
  // (IT-201-I recapture worksheets), so each row below is rate x taxable income, to the worksheets whole-dollar rounding.
  it.each([
    ['single', 8_000, 300_000, 0.0685],
    ['single', 8_000, 2_000_000, 0.0965],
    ['single', 8_000, 6_000_000, 0.103],
    ['single', 8_000, 30_000_000, 0.109],
    ['mfs', 8_000, 2_000_000, 0.0965],
    ['mfj', 16_050, 200_000, 0.06],
    ['mfj', 16_050, 500_000, 0.0685],
    ['mfj', 16_050, 3_000_000, 0.0965],
    ['mfj', 16_050, 6_000_000, 0.103],
    ['mfj', 16_050, 30_000_000, 0.109],
    ['hoh', 11_200, 400_000, 0.0685],
    ['hoh', 11_200, 2_000_000, 0.0965],
    ['hoh', 11_200, 6_000_000, 0.103],
    ['hoh', 11_200, 30_000_000, 0.109],
  ] as const)(
    'taxes %s taxable income of $%i at a flat %d after recapture',
    (filingStatus, deduction, taxableIncome, rate) => {
      const tax = nyTax({ filingStatus, wages: taxableIncome + deduction });
      expect(Math.abs(tax - rate * taxableIncome)).toBeLessThanOrEqual(5);
    },
  );

  it('gives the same tax for 2024 and 2025', () => {
    expect(nyTax({ taxYear: 2024, wages: 150_000 })).toBe(nyTax({ taxYear: 2025, wages: 150_000 }));
  });
});

describe('New York treatment of interest', () => {
  const base = { state: 'NY', taxYear: 2025, wages: 150_000 } as const;
  const stateTax = (extra: Parameters<typeof makeInput>[0]) =>
    calculateTax(makeInput({ ...base, ...extra })).state!.tax;

  it('exempts Treasury interest and New York municipal interest', () => {
    expect(stateTax({ treasuryInterest: 20_000 })).toBe(stateTax({}));
    expect(stateTax({ inStateMuniInterest: 20_000 })).toBe(stateTax({}));
  });

  it("taxes other states' municipal interest", () => {
    expect(stateTax({ outOfStateMuniInterest: 20_000 })).toBeGreaterThan(stateTax({}));
  });
});

describe('New York City resident tax', () => {
  const nyc = (overrides: Parameters<typeof makeInput>[0] = {}) =>
    calculateTax(makeInput({ state: 'NY', locality: 'NYC', taxYear: 2025, ...overrides }));

  it('applies the city schedule to NY taxable income (single, TI $92,000)', () => {
    expect(nyc({ wages: 100_000 }).local!.tax).toBeCloseTo(1_813 + 0.03876 * (92_000 - 50_000), 0);
  });

  it('adds the city tax to the total and charges no city recapture', () => {
    const result = nyc({ wages: 500_000 });
    expect(result.totalTax).toBeCloseTo(result.federal.tax + result.state!.tax + result.local!.tax, 6);
    expect(result.local!.tax).toBeCloseTo(1_813 + 0.03876 * (492_000 - 50_000), 0);
  });

  it('exempts Treasury interest and taxes the same out-of-state municipal interest as the state', () => {
    const base = nyc({ wages: 100_000 }).local!.tax;
    expect(nyc({ wages: 100_000, treasuryInterest: 20_000 }).local!.tax).toBe(base);
    expect(nyc({ wages: 100_000, inStateMuniInterest: 20_000 }).local!.tax).toBe(base);
    expect(nyc({ wages: 100_000, outOfStateMuniInterest: 20_000 }).local!.tax).toBeGreaterThan(base);
  });

  it('has no city tax without the locality, or outside New York', () => {
    expect(nyc({ locality: null }).local).toBeNull();
    expect(calculateTax(makeInput({ state: 'CA', locality: 'NYC' })).local).toBeNull();
  });

  it('normalizeInput drops a locality that does not belong to the state', () => {
    expect(normalizeInput(makeInput({ state: 'NY', locality: 'NYC' })).locality).toBe('NYC');
    expect(normalizeInput(makeInput({ state: 'CA', locality: 'NYC' })).locality).toBeNull();
    expect(normalizeInput(makeInput({ state: 'NY', locality: 'toString' })).locality).toBeNull();
  });
});
