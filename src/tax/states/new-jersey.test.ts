import { describe, expect, it } from 'vitest';
import { calculateTax } from '../calculate';
import { makeInput } from '../testUtils';

// The NJ-1040 instructions print each schedule as "rate x taxable income - subtract". Wages are set so
// taxable income is wages less the $1,000 personal exemption ($2,000 on a joint return); NJ has no
// standard deduction.
const njTax = (overrides: Parameters<typeof makeInput>[0]) =>
  calculateTax(makeInput({ state: 'NJ', taxYear: 2025, ...overrides })).state!.tax;

describe('New Jersey tax computation', () => {
  it.each([
    ['single, $30,000 taxable', 'single', 30_000, 1_000, 0.0175 * 30_000 - 70],
    ['single, $75,000 taxable', 'single', 75_000, 1_000, 0.0637 * 75_000 - 2_126.25],
    ['single, $600,000 taxable', 'single', 600_000, 1_000, 0.0897 * 600_000 - 15_126.25],
    ['single, $1,500,000 taxable', 'single', 1_500_000, 1_000, 0.1075 * 1_500_000 - 32_926.25],
    ['joint, $60,000 taxable', 'mfj', 60_000, 2_000, 0.0245 * 60_000 - 420],
    ['joint, $200,000 taxable', 'mfj', 200_000, 2_000, 0.0637 * 200_000 - 4_042.5],
    ['head of household uses the joint table, $200,000 taxable', 'hoh', 200_000, 1_000, 0.0637 * 200_000 - 4_042.5],
    [
      'married filing separately uses the single table, $75,000 taxable',
      'mfs',
      75_000,
      1_000,
      0.0637 * 75_000 - 2_126.25,
    ],
  ] as const)('matches the published schedule: %s', (_name, filingStatus, taxable, exemption, expected) => {
    expect(njTax({ filingStatus, wages: taxable + exemption })).toBeCloseTo(expected, 1);
  });

  it('gives the same tax for 2024 and 2025', () => {
    expect(njTax({ taxYear: 2024, wages: 90_000 })).toBe(njTax({ taxYear: 2025, wages: 90_000 }));
  });
});

describe('New Jersey treatment of interest', () => {
  const stateTax = (extra: Parameters<typeof makeInput>[0]) =>
    calculateTax(makeInput({ state: 'NJ', taxYear: 2025, wages: 100_000, ...extra })).state!.tax;

  it('exempts Treasury interest and New Jersey municipal interest', () => {
    expect(stateTax({ treasuryInterest: 20_000 })).toBe(stateTax({}));
    expect(stateTax({ inStateMuniInterest: 20_000 })).toBe(stateTax({}));
  });

  it("taxes other states' municipal interest", () => {
    expect(stateTax({ outOfStateMuniInterest: 20_000 })).toBeGreaterThan(stateTax({}));
  });
});
