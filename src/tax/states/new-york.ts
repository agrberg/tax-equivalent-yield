import { bracketsToBands, taxOverRange } from '../engine';
import type { SurchargeRule } from '../surcharges';
import type { FilingStatus, OrdinaryBracket } from '../types';
import type { LocalityRules, LocalityYearTables, StateRules, StateYearTables } from './types';

const ladder = (rates: number[], mins: number[]): OrdinaryBracket[] =>
  mins.map((min, i) => ({ rate: rates[i], min, max: mins[i + 1] ?? Infinity }));

const NY_RATES = [0.04, 0.045, 0.0525, 0.055, 0.06, 0.0685, 0.0965, 0.103, 0.109];
const NYC_RATES = [0.03078, 0.03762, 0.03819, 0.03876];

const IT201I_2025 =
  'NY Dept. of Taxation and Finance, 2025 IT-201-I (rate schedules, tax benefit recapture worksheets)';
const IT201I_2024 =
  'NY Dept. of Taxation and Finance, 2024 IT-201-I (rate schedules, tax benefit recapture worksheets)';

// The 2024 and 2025 schedules, deductions, and recapture worksheets are identical.
const single = ladder(NY_RATES, [0, 8500, 11700, 13900, 80650, 215400, 1077550, 5000000, 25000000]);
const joint = ladder(NY_RATES, [0, 17150, 23600, 27900, 161550, 323200, 2155350, 5000000, 25000000]);
const headOfHousehold = ladder(NY_RATES, [0, 12800, 17650, 20900, 107650, 269300, 1616450, 5000000, 25000000]);
const ordinaryBrackets = { single, mfs: single, mfj: joint, hoh: headOfHousehold };
const standardDeduction = { single: 8000, mfs: 8000, mfj: 16050, hoh: 11200 };

const nyYear = (year: number, source: string): StateYearTables => ({
  year,
  source,
  ordinaryBrackets,
  standardDeduction,
});

const nycSingle = ladder(NYC_RATES, [0, 12000, 25000, 50000]);
const nycJoint = ladder(NYC_RATES, [0, 21600, 45000, 90000]);
const nycHeadOfHousehold = ladder(NYC_RATES, [0, 14400, 30000, 60000]);
const nycBrackets = { single: nycSingle, mfs: nycSingle, mfj: nycJoint, hoh: nycHeadOfHousehold };
const nycYear = (year: number, source: string): LocalityYearTables => ({
  year,
  source,
  ordinaryBrackets: nycBrackets,
});

export const NEW_YORK_CITY: LocalityRules = {
  code: 'NYC',
  name: 'New York City',
  years: [nycYear(2025, IT201I_2025), nycYear(2024, IT201I_2024)],
};

/**
 * The "tax benefit recapture": above NY AGI of $107,650 the benefit of the lower brackets phases out
 * over $50,000 of AGI, until the whole taxable income is taxed at the rate of its top bracket. Figures
 * are the IT-201-I worksheet constants.
 */
const RECAPTURE_START_AGI = 107_650;
const RECAPTURE_PHASE_IN = 50_000;
const FLAT_TOP_AGI = 25_000_000;
const TOP_RATE = 0.109;

interface RecaptureBracket {
  from: number;
  base: number;
  incremental: number;
}

interface RecaptureRules {
  /** Taxable income up to this amount follows the lower-bracket worksheet with `flatRate`. */
  lowerBracketTop: number;
  flatRate: number;
  upper: RecaptureBracket[];
}

const RECAPTURE: Record<FilingStatus, RecaptureRules> = {
  single: {
    lowerBracketTop: 215_400,
    flatRate: 0.06,
    upper: [
      { from: 215_400, base: 568, incremental: 1_831 },
      { from: 1_077_550, base: 2_399, incremental: 30_172 },
      { from: 5_000_000, base: 32_571, incremental: 32_500 },
    ],
  },
  mfs: {
    lowerBracketTop: 215_400,
    flatRate: 0.06,
    upper: [
      { from: 215_400, base: 568, incremental: 1_831 },
      { from: 1_077_550, base: 2_399, incremental: 30_172 },
      { from: 5_000_000, base: 32_571, incremental: 32_500 },
    ],
  },
  mfj: {
    lowerBracketTop: 161_550,
    flatRate: 0.055,
    upper: [
      { from: 161_550, base: 333, incremental: 807 },
      { from: 323_200, base: 1_140, incremental: 2_747 },
      { from: 2_155_350, base: 3_887, incremental: 60_350 },
      { from: 5_000_000, base: 64_237, incremental: 32_500 },
    ],
  },
  hoh: {
    lowerBracketTop: 269_300,
    flatRate: 0.06,
    upper: [
      { from: 269_300, base: 787, incremental: 2_289 },
      { from: 1_616_450, base: 3_076, incremental: 45_261 },
      { from: 5_000_000, base: 48_337, incremental: 32_500 },
    ],
  },
};

/** The worksheet's fraction of the benefit lost: AGI over `start`, out of $50,000, to four decimals. */
const phaseInFraction = (agi: number, start: number): number =>
  Math.round((Math.min(Math.max(agi - start, 0), RECAPTURE_PHASE_IN) / RECAPTURE_PHASE_IN) * 1e4) / 1e4;

function recaptureRule(filingStatus: FilingStatus, tables: StateYearTables): SurchargeRule {
  const label = 'Tax benefit recapture';
  const bands = bracketsToBands(tables.ordinaryBrackets[filingStatus]);
  const rules = RECAPTURE[filingStatus];
  const recapture = (taxableIncome: number, agi: number): number => {
    if (agi <= RECAPTURE_START_AGI) return 0;
    const scheduleTax = taxOverRange(0, taxableIncome, bands);
    if (agi > FLAT_TOP_AGI) return TOP_RATE * taxableIncome - scheduleTax;
    if (taxableIncome <= rules.lowerBracketTop) {
      return (rules.flatRate * taxableIncome - scheduleTax) * phaseInFraction(agi, RECAPTURE_START_AGI);
    }
    const bracket = [...rules.upper].reverse().find((b) => taxableIncome > b.from) ?? rules.upper[0];
    return bracket.base + bracket.incremental * phaseInFraction(agi, bracket.from);
  };
  return {
    key: 'recapture',
    label,
    shortLabel: 'Recapture',
    rate: 0,
    attribution: { kind: 'investment' },
    assess(ctx) {
      const amount = Math.max(0, recapture(ctx.taxableIncome, ctx.magi));
      return {
        key: 'recapture',
        label,
        applies: amount > 0,
        rate: 0,
        threshold: RECAPTURE_START_AGI,
        incomeMeasured: ctx.magi,
        incomeOverThreshold: Math.max(0, ctx.magi - RECAPTURE_START_AGI),
        taxedAmount: ctx.taxableIncome,
        amount,
      };
    },
  };
}

export const NEW_YORK: StateRules = {
  code: 'NY',
  name: 'New York',
  years: [nyYear(2025, IT201I_2025), nyYear(2024, IT201I_2024)],
  taxesInStateMuniInterest: false,
  taxesOutOfStateMuniInterest: true,
  surcharges: (filingStatus, tables) => [recaptureRule(filingStatus, tables)],
  localities: { NYC: NEW_YORK_CITY },
};
