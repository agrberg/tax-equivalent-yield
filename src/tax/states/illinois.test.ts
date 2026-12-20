import { describe, expect, it } from 'vitest';
import { calculateTax } from '../calculate';
import { makeInput } from '../testUtils';

const ilTax = (overrides: Parameters<typeof makeInput>[0]) =>
  calculateTax(makeInput({ state: 'IL', taxYear: 2025, ...overrides })).state!.tax;

describe('Illinois tax computation', () => {
  it('charges 4.95% of income after the $2,850 exemption allowance (IL-1040 instructions)', () => {
    expect(ilTax({ wages: 100_000 })).toBeCloseTo(0.0495 * (100_000 - 2_850), 2);
  });

  it('allows two exemptions on a joint return and uses the 2024 amount for 2024', () => {
    expect(ilTax({ filingStatus: 'mfj', wages: 100_000 })).toBeCloseTo(0.0495 * (100_000 - 5_700), 2);
    expect(ilTax({ taxYear: 2024, wages: 100_000 })).toBeCloseTo(0.0495 * (100_000 - 2_775), 2);
  });

  it('keeps the allowance at federal AGI $250,000 and drops it at $250,001 for a single filer', () => {
    expect(ilTax({ wages: 250_000 })).toBeCloseTo(0.0495 * (250_000 - 2_850), 2);
    expect(ilTax({ wages: 250_001 })).toBeCloseTo(0.0495 * 250_001, 2);
  });

  it('moves the cliff to $500,000 on a joint return', () => {
    expect(ilTax({ filingStatus: 'mfj', wages: 500_000 })).toBeCloseTo(0.0495 * (500_000 - 5_700), 2);
    expect(ilTax({ filingStatus: 'mfj', wages: 500_001 })).toBeCloseTo(0.0495 * 500_001, 2);
  });

  it('exempts Treasury interest, and taxes Illinois and other states municipal interest (Schedule M exempts only a short list of Illinois issuers)', () => {
    const base = ilTax({ wages: 100_000 });
    expect(ilTax({ wages: 100_000, treasuryInterest: 20_000 })).toBe(base);
    expect(ilTax({ wages: 100_000, inStateMuniInterest: 20_000 })).toBeCloseTo(base + 0.0495 * 20_000, 2);
    expect(ilTax({ wages: 100_000, outOfStateMuniInterest: 20_000 })).toBeCloseTo(base + 0.0495 * 20_000, 2);
  });
});
