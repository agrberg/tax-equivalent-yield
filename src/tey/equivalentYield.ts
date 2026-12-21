import { calculateTax } from 'ledger-tax/tax/calculate';
import type { TaxInput } from 'ledger-tax/tax/types';

export type ProductKind = 'inStateMuni' | 'outOfStateMuni' | 'treasury' | 'corporate' | 'cd';

export const PRODUCT_KINDS: readonly ProductKind[] = ['inStateMuni', 'outOfStateMuni', 'treasury', 'corporate', 'cd'];

/** The `TaxInput` field that receives each product's interest. A CD and a corporate bond are taxed alike. */
const PRODUCT_FIELD = {
  inStateMuni: 'inStateMuniInterest',
  outOfStateMuni: 'outOfStateMuniInterest',
  treasury: 'treasuryInterest',
  corporate: 'interest',
  cd: 'interest',
} as const satisfies Record<ProductKind, keyof TaxInput>;

const SOLVER_ITERATIONS = 100;
const MAX_SOLVED_YIELD = 1;
const MIN_HOLDING = 1;

export interface Product {
  kind: ProductKind;
  /** Annual yield as a fraction (0.035 = 3.5%). A CD is quoted as a compounded yield, every other product as a bond yield. */
  yield: number;
}

export interface YieldComparisonInput {
  /** Everything else the filer earns. The bond holding is added on top of it. */
  profile: TaxInput;
  /** Dollars invested in the product. Below $1 counts as $1. */
  holding: number;
  anchor: Product;
}

export interface EquivalentYield {
  kind: ProductKind;
  yield: number;
  /** Tax the holding's interest adds, in dollars, in total and by jurisdiction. */
  taxOnInterest: number;
  federalTax: number;
  stateTax: number;
  localTax: number;
  /** Each tax as a share of the interest: the blended rate over the whole holding. */
  blendedTaxRate: number;
  federalTaxRate: number;
  stateTaxRate: number;
  localTaxRate: number;
  afterTaxYield: number;
}

/** A CD's compounded yield and the matching bond yield (two semiannual coupons a year). */
const cdYieldFromBond = (bondYield: number): number => (1 + bondYield / 2) ** 2 - 1;
const bondYieldFromCd = (cdYield: number): number => 2 * (Math.sqrt(1 + cdYield) - 1);

const toBondYield = (product: Product): number =>
  product.kind === 'cd' ? bondYieldFromCd(product.yield) : product.yield;

interface TaxBySource {
  federal: number;
  state: number;
  local: number;
}

const taxBySource = (input: TaxInput): TaxBySource => {
  const result = calculateTax(input);
  return { federal: result.federal.tax, state: result.state?.tax ?? 0, local: result.local?.tax ?? 0 };
};

const withInterest = (profile: TaxInput, kind: ProductKind, interest: number): TaxInput => ({
  ...profile,
  [PRODUCT_FIELD[kind]]: profile[PRODUCT_FIELD[kind]] + interest,
});

/**
 * Tax the extra interest adds, measured by totalling the whole return with and without it, so
 * brackets, NIIT, and surcharges all count. A product the tax code exempts adds exactly 0.
 */
function taxOnInterest(profile: TaxInput, kind: ProductKind, interest: number): TaxBySource {
  const after = taxBySource(withInterest(profile, kind, interest));
  const before = taxBySource(profile);
  return {
    federal: after.federal - before.federal,
    state: after.state - before.state,
    local: after.local - before.local,
  };
}

const totalOf = (tax: TaxBySource): number => tax.federal + tax.state + tax.local;

/**
 * The bond yield at which `kind` leaves `targetAfterTax` dollars after tax. After-tax dollars rise
 * with yield (no marginal rate reaches 100%), so bisection finds the one answer. A closed form
 * `y / (1 − rate)` would hold the rate fixed and miss the brackets the extra interest crosses.
 */
function solveYield(profile: TaxInput, kind: ProductKind, holding: number, targetAfterTax: number): number {
  const afterTax = (bondYield: number) => {
    const interest = bondYield * holding;
    return interest - totalOf(taxOnInterest(profile, kind, interest));
  };
  let low = 0;
  let high = MAX_SOLVED_YIELD;
  for (let i = 0; i < SOLVER_ITERATIONS; i++) {
    const mid = (low + high) / 2;
    if (afterTax(mid) < targetAfterTax) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

/**
 * The yield each product needs to leave the same after-tax dollars as the anchor product, for this
 * filer and this holding size.
 */
export function equivalentYields({ profile, holding, anchor }: YieldComparisonInput): EquivalentYield[] {
  const size = Math.max(holding, MIN_HOLDING);
  const anchorInterest = toBondYield(anchor) * size;
  const targetAfterTax = anchorInterest - totalOf(taxOnInterest(profile, anchor.kind, anchorInterest));

  return PRODUCT_KINDS.map((kind) => {
    const bondYield = kind === anchor.kind ? toBondYield(anchor) : solveYield(profile, kind, size, targetAfterTax);
    const interest = bondYield * size;
    const tax = taxOnInterest(profile, kind, interest);
    const total = totalOf(tax);
    const rateOf = (dollars: number) => (interest > 0 ? dollars / interest : 0);
    const quoted = kind === 'cd' ? cdYieldFromBond(bondYield) : bondYield;
    return {
      kind,
      yield: kind === anchor.kind ? anchor.yield : quoted,
      taxOnInterest: total,
      federalTax: tax.federal,
      stateTax: tax.state,
      localTax: tax.local,
      blendedTaxRate: rateOf(total),
      federalTaxRate: rateOf(tax.federal),
      stateTaxRate: rateOf(tax.state),
      localTaxRate: rateOf(tax.local),
      afterTaxYield: (interest - total) / size,
    };
  });
}
