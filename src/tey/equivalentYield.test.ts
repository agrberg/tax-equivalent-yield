import { describe, expect, it } from 'vitest';
import { calculateTax } from 'ledger-tax/tax/calculate';
import { makeInput } from 'ledger-tax/tax/testUtils';
import { equivalentYields, type ProductKind } from './equivalentYield';

const HOLDING = 1_000_000;
const highEarner = makeInput({ taxYear: 2025, wages: 250_000 });

const yieldOf = (rows: ReturnType<typeof equivalentYields>, kind: ProductKind) =>
  rows.find((r) => r.kind === kind)!.yield;

describe('equivalentYields anchored on an in-state muni', () => {
  const rows = equivalentYields({
    profile: highEarner,
    holding: HOLDING,
    anchor: { kind: 'inStateMuni', yield: 0.035 },
  });

  it('returns the anchor unchanged', () => {
    expect(yieldOf(rows, 'inStateMuni')).toBe(0.035);
  });

  it('needs a corporate yield above the bracket-lookup answer, because NIIT and bracket crossing add tax', () => {
    const bracketLookup = 0.035 / (1 - 0.35);
    expect(yieldOf(rows, 'corporate')).toBeGreaterThan(bracketLookup);
    // Hand estimate: about $56.6k of interest on $1M, so about 5.66%.
    expect(yieldOf(rows, 'corporate')).toBeGreaterThan(0.056);
    expect(yieldOf(rows, 'corporate')).toBeLessThan(0.057);
  });

  it('leaves the same after-tax dollars as the muni, to the cent', () => {
    const corporate = yieldOf(rows, 'corporate');
    const base = calculateTax(highEarner).totalTax;
    const withBond = calculateTax({ ...highEarner, interest: corporate * HOLDING }).totalTax;
    expect(corporate * HOLDING - (withBond - base)).toBeCloseTo(0.035 * HOLDING, 2);
  });

  it('agrees with a brute-force scan of yields', () => {
    const target = 0.035 * HOLDING;
    const base = calculateTax(highEarner).totalTax;
    let best = 0;
    let bestGap = Infinity;
    for (let y = 0.05; y <= 0.065; y += 0.00001) {
      const afterTax = y * HOLDING - (calculateTax({ ...highEarner, interest: y * HOLDING }).totalTax - base);
      const gap = Math.abs(afterTax - target);
      if (gap < bestGap) {
        bestGap = gap;
        best = y;
      }
    }
    expect(yieldOf(rows, 'corporate')).toBeCloseTo(best, 4);
  });

  it('prices a Treasury like a corporate bond and an out-of-state muni like an in-state muni (federal only)', () => {
    expect(yieldOf(rows, 'treasury')).toBeCloseTo(yieldOf(rows, 'corporate'), 8);
    expect(yieldOf(rows, 'outOfStateMuni')).toBeCloseTo(0.035, 10);
  });

  it('quotes the CD as a compounded yield of the corporate yield', () => {
    const corporate = yieldOf(rows, 'corporate');
    expect(yieldOf(rows, 'cd')).toBeCloseTo((1 + corporate / 2) ** 2 - 1, 10);
  });
});

describe('equivalentYields negative cases', () => {
  it('a filer with no taxable income needs no extra yield', () => {
    const rows = equivalentYields({
      profile: makeInput({ taxYear: 2025 }),
      holding: 10_000,
      anchor: { kind: 'inStateMuni', yield: 0.03 },
    });
    expect(yieldOf(rows, 'corporate')).toBeCloseTo(0.03, 6);
  });

  it('a zero anchor yield gives zero everywhere', () => {
    const rows = equivalentYields({
      profile: highEarner,
      holding: HOLDING,
      anchor: { kind: 'inStateMuni', yield: 0 },
    });
    rows.forEach((r) => expect(r.yield).toBeCloseTo(0, 10));
  });
});

describe('equivalentYields anchored on a corporate bond', () => {
  it('gives a muni yield below the corporate yield and round-trips', () => {
    const forward = equivalentYields({
      profile: highEarner,
      holding: HOLDING,
      anchor: { kind: 'inStateMuni', yield: 0.035 },
    });
    const corporate = yieldOf(forward, 'corporate');
    const back = equivalentYields({
      profile: highEarner,
      holding: HOLDING,
      anchor: { kind: 'corporate', yield: corporate },
    });
    expect(yieldOf(back, 'inStateMuni')).toBeCloseTo(0.035, 6);
    expect(yieldOf(back, 'inStateMuni')).toBeLessThan(corporate);
  });

  it('round-trips through a CD anchor', () => {
    const forward = equivalentYields({
      profile: highEarner,
      holding: HOLDING,
      anchor: { kind: 'inStateMuni', yield: 0.035 },
    });
    const back = equivalentYields({
      profile: highEarner,
      holding: HOLDING,
      anchor: { kind: 'cd', yield: yieldOf(forward, 'cd') },
    });
    expect(yieldOf(back, 'inStateMuni')).toBeCloseTo(0.035, 6);
  });
});

describe('equivalentYields with a state', () => {
  const californian = makeInput({ taxYear: 2025, wages: 250_000, state: 'CA' });
  const rows = equivalentYields({
    profile: californian,
    holding: HOLDING,
    anchor: { kind: 'inStateMuni', yield: 0.035 },
  });

  it('orders the products by how much tax each pays: in-state muni, out-of-state muni, Treasury, corporate', () => {
    expect(yieldOf(rows, 'inStateMuni')).toBe(0.035);
    expect(yieldOf(rows, 'outOfStateMuni')).toBeGreaterThan(yieldOf(rows, 'inStateMuni'));
    expect(yieldOf(rows, 'treasury')).toBeGreaterThan(yieldOf(rows, 'outOfStateMuni'));
    expect(yieldOf(rows, 'corporate')).toBeGreaterThan(yieldOf(rows, 'treasury'));
  });

  it('needs an out-of-state muni near 3.5% / (1 - 9.3%), California tax only', () => {
    const outOfState = yieldOf(rows, 'outOfStateMuni');
    expect(outOfState).toBeGreaterThan(0.0385);
    expect(outOfState).toBeLessThan(0.0387);
  });

  it('charges the Treasury no California tax and the corporate bond both', () => {
    const treasury = rows.find((r) => r.kind === 'treasury')!;
    const noState = equivalentYields({
      profile: { ...californian, state: null },
      holding: HOLDING,
      anchor: { kind: 'inStateMuni', yield: 0.035 },
    });
    expect(treasury.yield).toBeCloseTo(yieldOf(noState, 'treasury'), 8);
    expect(yieldOf(rows, 'corporate')).toBeGreaterThan(yieldOf(noState, 'corporate'));
  });
});

describe('equivalentYields splits tax by jurisdiction', () => {
  const californian = makeInput({ taxYear: 2025, wages: 100_000, state: 'CA' });
  const rows = equivalentYields({
    profile: californian,
    holding: 10_000,
    anchor: { kind: 'inStateMuni', yield: 0.03 },
  });
  const rowOf = (kind: ProductKind) => rows.find((r) => r.kind === kind)!;

  it('adds federal and state tax up to the total', () => {
    rows.forEach((r) => expect(r.federalTax + r.stateTax).toBeCloseTo(r.taxOnInterest, 8));
  });

  it('charges a Treasury federal tax only and an out-of-state muni state tax only', () => {
    expect(rowOf('treasury').stateTax).toBe(0);
    expect(rowOf('treasury').federalTax).toBeGreaterThan(0);
    expect(rowOf('outOfStateMuni').federalTax).toBe(0);
    expect(rowOf('outOfStateMuni').stateTax).toBeGreaterThan(0);
  });

  it('charges the in-state muni neither, and the corporate bond both', () => {
    expect(rowOf('inStateMuni').federalTax + rowOf('inStateMuni').stateTax).toBe(0);
    expect(rowOf('corporate').federalTax).toBeGreaterThan(0);
    expect(rowOf('corporate').stateTax).toBeGreaterThan(0);
  });

  it('reports each jurisdiction as a share of the interest', () => {
    const corporate = rowOf('corporate');
    const interest = corporate.federalTax / corporate.federalTaxRate;
    expect(corporate.stateTax / interest).toBeCloseTo(corporate.stateTaxRate, 8);
    expect(corporate.federalTaxRate + corporate.stateTaxRate).toBeCloseTo(corporate.blendedTaxRate, 8);
  });

  it('has no state tax when no state is selected', () => {
    const noState = equivalentYields({
      profile: { ...californian, state: null },
      holding: 10_000,
      anchor: { kind: 'inStateMuni', yield: 0.03 },
    });
    noState.forEach((r) => expect(r.stateTax).toBe(0));
  });
});

describe('equivalentYields with a locality', () => {
  const newYorker = makeInput({ taxYear: 2025, wages: 100_000, state: 'NY', locality: 'NYC' });
  const rows = equivalentYields({ profile: newYorker, holding: 10_000, anchor: { kind: 'inStateMuni', yield: 0.03 } });
  const rowOf = (kind: ProductKind) => rows.find((r) => r.kind === kind)!;

  it('splits tax three ways that add up to the total', () => {
    rows.forEach((r) => expect(r.federalTax + r.stateTax + r.localTax).toBeCloseTo(r.taxOnInterest, 8));
  });

  it('charges an out-of-state muni state and city tax but no federal tax', () => {
    const muni = rowOf('outOfStateMuni');
    expect(muni.federalTax).toBe(0);
    expect(muni.stateTax).toBeGreaterThan(0);
    expect(muni.localTax).toBeGreaterThan(0);
  });

  it('charges a Treasury federal tax only', () => {
    const treasury = rowOf('treasury');
    expect(treasury.stateTax).toBe(0);
    expect(treasury.localTax).toBe(0);
    expect(treasury.federalTax).toBeGreaterThan(0);
  });

  it('needs a higher corporate yield than the same filer outside the city', () => {
    const outsideCity = equivalentYields({
      profile: { ...newYorker, locality: null },
      holding: 10_000,
      anchor: { kind: 'inStateMuni', yield: 0.03 },
    });
    expect(yieldOf(rows, 'corporate')).toBeGreaterThan(yieldOf(outsideCity, 'corporate'));
    outsideCity.forEach((r) => expect(r.localTax).toBe(0));
  });
});

describe('equivalentYields with a state', () => {
  const rows = equivalentYields({
    profile: makeInput({ taxYear: 2025, wages: 250_000, state: 'NY' }),
    holding: HOLDING,
    anchor: { kind: 'inStateMuni', yield: 0.035 },
  });
  const rowOf = (kind: ProductKind) => rows.find((r) => r.kind === kind)!;

  it('charges state tax on a CD like a corporate bond, and none on a Treasury', () => {
    expect(rowOf('cd').stateTax).toBeGreaterThan(0);
    expect(rowOf('cd').stateTax).toBeCloseTo(rowOf('corporate').stateTax, 6);
    expect(rowOf('treasury').stateTax).toBe(0);
  });
});

describe('equivalentYields with an empty holding', () => {
  it('counts the holding as $1, so a non-anchor row still solves to a real yield', () => {
    const rows = equivalentYields({
      profile: highEarner,
      holding: 0,
      anchor: { kind: 'inStateMuni', yield: 0.035 },
    });
    expect(yieldOf(rows, 'corporate')).toBeGreaterThan(0.05);
  });
});
