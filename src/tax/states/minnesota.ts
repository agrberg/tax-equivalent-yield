import type { SurchargeRule } from '../surcharges';
import { ladder } from './ladder';
import type { StateRules, StateYearTables } from './types';

const MN_M1_2025 =
  'Minnesota Department of Revenue, 2025 Form M1 instructions (rate schedule, Worksheet A, standard deduction)';
const MN_M1_2024 =
  'Minnesota Department of Revenue, 2024 Form M1 instructions (rate schedule, Worksheet A, standard deduction)';

const MN_RATES = [0.0535, 0.068, 0.0785, 0.0985];

// The "over" amounts of the M1 rate schedules, Single, Married joint, Head of household, Married separate.
const brackets2025 = {
  single: ladder(MN_RATES, [0, 32570, 106990, 198630]),
  mfj: ladder(MN_RATES, [0, 47620, 189180, 330410]),
  hoh: ladder(MN_RATES, [0, 40100, 161130, 264050]),
  mfs: ladder(MN_RATES, [0, 23810, 94590, 165205]),
};
const brackets2024 = {
  single: ladder(MN_RATES, [0, 31690, 104090, 193240]),
  mfj: ladder(MN_RATES, [0, 46330, 184040, 321450]),
  hoh: ladder(MN_RATES, [0, 39010, 156760, 256880]),
  mfs: ladder(MN_RATES, [0, 23165, 92020, 160725]),
};

const MN_2025: StateYearTables = {
  year: 2025,
  source: MN_M1_2025,
  ordinaryBrackets: brackets2025,
  standardDeduction: { single: 14950, mfs: 14950, mfj: 29900, hoh: 22500 },
};
const MN_2024: StateYearTables = {
  year: 2024,
  source: MN_M1_2024,
  ordinaryBrackets: brackets2024,
  standardDeduction: { single: 14575, mfs: 14575, mfj: 29150, hoh: 21900 },
};

/**
 * Worksheet A: federal AGI above `start` reduces the standard deduction by 3% of the excess up to
 * `steepStart`, then by 10% of the excess over `steepStart`, and never by more than 80%. Married
 * filing separately uses half of each amount. Worksheet B (a flat 80% above $1,083,150 in 2025) gives
 * the same result as the capped formula.
 */
const PHASE_OUT_START: Record<number, { start: number; steepStart: number }> = {
  2025: { start: 238_950, steepStart: 330_300 },
  2024: { start: 232_500, steepStart: 321_350 },
};
const SHALLOW_RATE = 0.03;
const STEEP_RATE = 0.1;
const MAX_REDUCTION = 0.8;

const NIIT_RATE = 0.01;
const NIIT_THRESHOLD = 1_000_000;

/**
 * 1% of net investment income over $1,000,000 for every filing status. The base here includes
 * other-state municipal interest, which Minnesota leaves out, so the tax is overstated only above $1,000,000.
 */
function netInvestmentIncomeRule(): SurchargeRule {
  const label = 'Minnesota Net Investment Income Tax';
  return {
    key: 'minnesotaNiit',
    label,
    shortLabel: 'MN NIIT',
    rate: NIIT_RATE,
    attribution: { kind: 'investment' },
    assess(ctx) {
      const incomeOverThreshold = Math.max(0, ctx.netInvestmentIncome - NIIT_THRESHOLD);
      const amount = incomeOverThreshold * NIIT_RATE;
      return {
        key: 'minnesotaNiit',
        label,
        applies: amount > 0,
        rate: NIIT_RATE,
        threshold: NIIT_THRESHOLD,
        incomeMeasured: ctx.netInvestmentIncome,
        incomeOverThreshold,
        taxedAmount: incomeOverThreshold,
        amount,
      };
    },
  };
}

export const MINNESOTA: StateRules = {
  code: 'MN',
  name: 'Minnesota',
  years: [MN_2025, MN_2024],
  taxesInStateMuniInterest: false,
  taxesOutOfStateMuniInterest: true,
  surcharges: () => [netInvestmentIncomeRule()],
  deduction({ filingStatus, tables, federalAgi }) {
    const standard = tables.standardDeduction[filingStatus];
    const { start, steepStart } = PHASE_OUT_START[tables.year];
    const scale = filingStatus === 'mfs' ? 0.5 : 1;
    const shallowPart = Math.max(0, Math.min(federalAgi, steepStart * scale) - start * scale);
    const steepPart = Math.max(0, federalAgi - steepStart * scale);
    const reduction = Math.min(MAX_REDUCTION * standard, SHALLOW_RATE * shallowPart + STEEP_RATE * steepPart);
    return standard - reduction;
  },
};
