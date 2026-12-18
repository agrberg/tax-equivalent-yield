import { describe, expect, it } from 'vitest';
import { calculateTax } from './calculate';
import { normalizeInput } from './input';
import { makeInput } from './testUtils';

// Above the single-filer NIIT threshold, so any leak of muni interest into NIIT shows up.
const highEarner = makeInput({ wages: 250_000, interest: 10_000 });

const niit = (input: ReturnType<typeof makeInput>) =>
  calculateTax(input).federal.surcharges.find((s) => s.key === 'niit')!.amount;

describe('tax-exempt municipal interest (federal)', () => {
  it.each(['inStateMuniInterest', 'outOfStateMuniInterest'] as const)(
    '%s adds no federal tax, no taxable income, and no NIIT',
    (field) => {
      const base = calculateTax(highEarner);
      const withMuni = calculateTax({ ...highEarner, [field]: 50_000 });
      expect(withMuni.totalTax).toBe(base.totalTax);
      expect(withMuni.totalIncome).toBe(base.totalIncome);
      expect(withMuni.federal.taxableIncome).toBe(base.federal.taxableIncome);
      expect(niit({ ...highEarner, [field]: 50_000 })).toBe(niit(highEarner));
    },
  );
});

describe('Treasury interest (federal)', () => {
  it('is taxed like ordinary interest, including NIIT', () => {
    const asInterest = makeInput({ wages: 250_000, interest: 50_000 });
    const asTreasury = makeInput({ wages: 250_000, treasuryInterest: 50_000 });
    expect(calculateTax(asTreasury).totalTax).toBe(calculateTax(asInterest).totalTax);
    expect(niit(asTreasury)).toBe(niit(asInterest));
    expect(niit(asTreasury)).toBeGreaterThan(0);
  });

  it('adds nothing when it is zero', () => {
    expect(calculateTax(makeInput({ wages: 250_000, treasuryInterest: 0 })).totalTax).toBe(
      calculateTax(makeInput({ wages: 250_000 })).totalTax,
    );
  });
});

describe('normalizeInput for the new interest fields', () => {
  it('fills missing fields with 0 and clamps negatives to 0', () => {
    const { treasuryInterest: _t, inStateMuniInterest: _i, ...legacy } = makeInput();
    const cleaned = normalizeInput({ ...legacy, outOfStateMuniInterest: -5 } as ReturnType<typeof makeInput>);
    expect(cleaned.treasuryInterest).toBe(0);
    expect(cleaned.inStateMuniInterest).toBe(0);
    expect(cleaned.outOfStateMuniInterest).toBe(0);
  });

  it('rounds to whole dollars', () => {
    expect(normalizeInput(makeInput({ treasuryInterest: 100.6, inStateMuniInterest: 20.4 }))).toMatchObject({
      treasuryInterest: 101,
      inStateMuniInterest: 20,
    });
  });
});
