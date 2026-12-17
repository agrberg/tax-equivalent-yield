import { describe, expect, it } from 'vitest';
import { calculateTax } from '../calculate';
import { makeInput } from '../testUtils';

const mdResult = (overrides: Parameters<typeof makeInput>[0]) =>
  calculateTax(makeInput({ state: 'MD', taxYear: 2025, ...overrides }));
const mdTax = (overrides: Parameters<typeof makeInput>[0]) => mdResult(overrides).state!.tax;

describe('Maryland tax computation', () => {
  // The booklet prints the base tax at each bound: $90.00 at $3,000, $4,697.50 at $100,000, $27,135 at $500,000, $58,385 at $1,000,000.
  it.each([
    ['$3,000', 3_000 + 3_350 + 3_200, 90],
    ['$100,000', 100_000 + 3_350 + 1_600, 4_697.5],
    ['$500,000', 500_000 + 3_350, 27_135],
    ['$1,000,000', 1_000_000 + 3_350, 58_385],
  ] as const)('matches the printed Schedule I base amount at taxable income %s in 2025', (_label, wages, printed) => {
    expect(mdTax({ wages })).toBeCloseTo(printed, 2);
  });

  it('matches the printed Schedule II base amounts for a joint filer in 2025', () => {
    expect(mdTax({ filingStatus: 'mfj', wages: 150_000 + 6_700 + 3_200 })).toBeCloseTo(7_072.5, 2);
    expect(mdTax({ filingStatus: 'mfj', wages: 600_000 + 6_700 })).toBeCloseTo(32_322.5, 2);
    expect(mdTax({ filingStatus: 'mfj', wages: 1_200_000 + 6_700 })).toBeCloseTo(69_822.5, 2);
  });

  it('uses a 15% standard deduction between the minimum and maximum in 2024', () => {
    expect(mdTax({ taxYear: 2024, wages: 100_000 })).toBeCloseTo(90 + 0.0475 * (100_000 - 2_700 - 3_200 - 3_000), 2);
    expect(mdTax({ taxYear: 2024, wages: 15_000 })).toBeCloseTo(90 + 0.0475 * (15_000 - 2_250 - 3_200 - 3_000), 2);
    expect(mdTax({ taxYear: 2024, wages: 10_000 })).toBeCloseTo(90 + 0.0475 * (10_000 - 1_800 - 3_200 - 3_000), 2);
  });

  it('steps the exemption down with federal AGI for a single filer', () => {
    const deduction = (wages: number) => mdResult({ wages }).state!.deduction;
    expect(deduction(100_000)).toBe(3_350 + 3_200);
    expect(deduction(100_001)).toBe(3_350 + 1_600);
    expect(deduction(125_001)).toBe(3_350 + 800);
    expect(deduction(150_001)).toBe(3_350);
  });

  it('keeps the exemption when Treasury interest lifts federal AGI over the step', () => {
    expect(mdResult({ wages: 100_000, treasuryInterest: 10_000 }).state!.deduction).toBe(3_350 + 3_200);
    expect(mdTax({ wages: 100_000, treasuryInterest: 10_000 })).toBe(mdTax({ wages: 100_000 }));
    expect(mdResult({ wages: 100_000, interest: 10_000 }).state!.deduction).toBe(3_350 + 1_600);
  });

  it('adds a 2% tax on the whole capital gain once federal AGI is over $350,000, in 2025 only', () => {
    const gainTax = (wages: number, taxYear = 2025) => mdTax({ taxYear, wages, longTermGains: 10_000 });
    expect(gainTax(340_001) - gainTax(340_000)).toBeCloseTo(200 + 0.0575, 1);
    expect(gainTax(340_000)).toBeCloseTo(mdTax({ wages: 350_000 }), 2);
    expect(gainTax(340_001, 2024) - gainTax(340_000, 2024)).toBeCloseTo(0.0575, 2);
  });

  it('exempts Treasury and Maryland municipal interest, and taxes other states municipal interest', () => {
    const base = mdTax({ wages: 200_000 });
    expect(mdTax({ wages: 200_000, treasuryInterest: 20_000 })).toBe(base);
    expect(mdTax({ wages: 200_000, inStateMuniInterest: 20_000 })).toBe(base);
    expect(mdTax({ wages: 200_000, outOfStateMuniInterest: 20_000 })).toBeCloseTo(base + 0.055 * 20_000, 2);
  });
});

describe('Maryland county tax', () => {
  const localTax = (locality: string, overrides: Parameters<typeof makeInput>[0] = {}) =>
    calculateTax(makeInput({ state: 'MD', taxYear: 2025, locality, wages: 203_350, ...overrides })).local!.tax;

  it('charges a flat county rate on the same taxable income', () => {
    expect(localTax('montgomery')).toBeCloseTo(0.032 * 200_000, 2);
    expect(localTax('worcester')).toBeCloseTo(0.0225 * 200_000, 2);
    expect(localTax('dorchester', { taxYear: 2024, wages: 202_700 })).toBeCloseTo(0.032 * 200_000, 2);
  });

  it('matches the printed Anne Arundel 2025 amounts at $400,000 and $480,000 joint', () => {
    expect(localTax('anne-arundel', { wages: 403_350 })).toBeCloseTo(11_640, 2);
    expect(localTax('anne-arundel', { filingStatus: 'mfj', wages: 480_000 + 6_700 })).toBeCloseTo(13_932, 2);
    expect(localTax('anne-arundel', { taxYear: 2024, wages: 400_000 + 2_700 })).toBeCloseTo(11_185, 2);
  });

  it('has no county tax until the filer picks a county', () => {
    expect(calculateTax(makeInput({ state: 'MD', taxYear: 2025, wages: 100_000 })).local).toBeNull();
  });
});
