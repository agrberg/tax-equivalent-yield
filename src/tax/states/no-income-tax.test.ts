import { describe, expect, it } from 'vitest';
import { calculateTax } from '../calculate';
import { makeInput } from '../testUtils';

describe('states with no income tax', () => {
  it.each(['AK', 'FL', 'NV', 'SD', 'TN', 'TX', 'WA', 'WY'] as const)('%s taxes no income in any year', (state) => {
    for (const taxYear of [2019, 2024, 2026]) {
      const result = calculateTax(
        makeInput({
          state,
          taxYear,
          wages: 400_000,
          interest: 50_000,
          treasuryInterest: 20_000,
          outOfStateMuniInterest: 30_000,
          longTermGains: 40_000,
        }),
      );
      expect(result.state!.tax).toBe(0);
      expect(result.stateTablesYear).toBe(taxYear);
    }
  });

  it('still taxes the same income federally', () => {
    const withState = calculateTax(makeInput({ state: 'TX', taxYear: 2025, wages: 400_000 }));
    const without = calculateTax(makeInput({ taxYear: 2025, wages: 400_000 }));
    expect(withState.totalTax).toBe(without.totalTax);
    expect(withState.totalTax).toBeGreaterThan(0);
  });
});
