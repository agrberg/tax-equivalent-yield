import type { SurchargeRule } from '../surcharges';
import { ladder } from './ladder';
import type { StateRules, StateYearTables } from './types';

const MA_RATES_AND_EXEMPTIONS = 'mass.gov, "Massachusetts tax rates" and "Massachusetts personal exemptions"';
const MA_SURTAX = 'mass.gov, "Massachusetts 4% surtax on taxable income" (surtax threshold)';

// A flat 5.00% on interest, dividends, wages, and long-term gains. Short-term gains are taxed at 8.5%, which is not modelled.
const flat = ladder([0.05], [0]);

// The personal exemption is the only deduction. Its amounts have not changed since 2008 (TIR 08-24).
const PERSONAL_EXEMPTION = { single: 4400, mfs: 4400, hoh: 6800, mfj: 8800 };

const massachusettsYear = (year: number): StateYearTables => ({
  year,
  source: `${MA_RATES_AND_EXEMPTIONS}; ${MA_SURTAX}`,
  ordinaryBrackets: { single: flat, mfs: flat, mfj: flat, hoh: flat },
  standardDeduction: PERSONAL_EXEMPTION,
});

/** The taxable income above which the 4% surtax applies. It is the same for every filing status and rises each year with inflation. */
const SURTAX_THRESHOLD: Record<number, number> = { 2026: 1_107_750, 2025: 1_083_150, 2024: 1_053_750 };
const SURTAX_RATE = 0.04;

function surtaxRule(threshold: number): SurchargeRule {
  const label = 'Massachusetts 4% surtax';
  return {
    key: 'massachusettsSurtax',
    label,
    shortLabel: 'MA surtax',
    rate: SURTAX_RATE,
    attribution: { kind: 'investment' },
    assess(ctx) {
      const incomeOverThreshold = Math.max(0, ctx.taxableIncome - threshold);
      const amount = incomeOverThreshold * SURTAX_RATE;
      return {
        key: 'massachusettsSurtax',
        label,
        applies: amount > 0,
        rate: SURTAX_RATE,
        threshold,
        incomeMeasured: ctx.taxableIncome,
        incomeOverThreshold,
        taxedAmount: incomeOverThreshold,
        amount,
      };
    },
  };
}

/**
 * Massachusetts exempts interest on its own bonds (TIR 80-2) and on Treasury bonds, bills, and notes, and
 * taxes interest on the bonds of every other state. Age, blindness, dependent, and medical exemptions are not modelled.
 */
export const MASSACHUSETTS: StateRules = {
  code: 'MA',
  name: 'Massachusetts',
  years: [massachusettsYear(2026), massachusettsYear(2025), massachusettsYear(2024)],
  taxesInStateMuniInterest: false,
  taxesOutOfStateMuniInterest: true,
  surcharges: (_filingStatus, tables) => [surtaxRule(SURTAX_THRESHOLD[tables.year])],
};
