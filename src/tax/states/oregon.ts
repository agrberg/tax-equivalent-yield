import type { FilingStatus } from '../types';
import { ladder } from './ladder';
import type { StateRules, StateYearTables } from './types';

const OR_40_2025 = 'Oregon Department of Revenue, 2025 Form OR-40 instructions and 2025 Publication OR-17';
const OR_40_2024 = 'Oregon Department of Revenue, 2024 Form OR-40 instructions and 2024 Publication OR-17';

const OR_RATES = [0.0475, 0.0675, 0.0875, 0.099];

// Chart S is single and married filing separately. Chart J is joint and head of household.
// 2024 base amounts under $50,000 are not printed, so they follow from the printed rates and bounds.
const chartS2025 = ladder(OR_RATES, [0, 4400, 11100, 125000]);
const chartJ2025 = ladder(OR_RATES, [0, 8800, 22200, 250000]);
const chartS2024 = ladder(OR_RATES, [0, 4300, 10750, 125000]);
const chartJ2024 = ladder(OR_RATES, [0, 8600, 21500, 250000]);

const OR_2025: StateYearTables = {
  year: 2025,
  source: OR_40_2025,
  ordinaryBrackets: { single: chartS2025, mfs: chartS2025, mfj: chartJ2025, hoh: chartJ2025 },
  standardDeduction: { single: 2835, mfs: 2835, mfj: 5670, hoh: 4560 },
};
const OR_2024: StateYearTables = {
  year: 2024,
  source: OR_40_2024,
  ordinaryBrackets: { single: chartS2024, mfs: chartS2024, mfj: chartJ2024, hoh: chartJ2024 },
  standardDeduction: { single: 2745, mfs: 2745, mfj: 5495, hoh: 4420 },
};

interface FederalTaxSubtraction {
  maximum: Record<FilingStatus, number>;
  /** The AGI where the maximum starts to shrink, the AGI width of each step, and the size of each step. */
  start: Record<FilingStatus, number>;
  width: Record<FilingStatus, number>;
  step: Record<FilingStatus, number>;
}

// Table 4 of the OR-40 instructions: the maximum falls by one step for each step of AGI over `start`.
const SUBTRACTION: Record<number, FederalTaxSubtraction> = {
  2025: {
    maximum: { single: 8500, mfs: 4250, mfj: 8500, hoh: 8500 },
    start: { single: 125_000, mfs: 125_000, mfj: 250_000, hoh: 250_000 },
    width: { single: 5000, mfs: 5000, mfj: 10_000, hoh: 10_000 },
    step: { single: 1700, mfs: 850, mfj: 1700, hoh: 1700 },
  },
  2024: {
    maximum: { single: 8250, mfs: 4125, mfj: 8250, hoh: 8250 },
    start: { single: 125_000, mfs: 125_000, mfj: 250_000, hoh: 250_000 },
    width: { single: 5000, mfs: 5000, mfj: 10_000, hoh: 10_000 },
    step: { single: 1650, mfs: 825, mfj: 1650, hoh: 1650 },
  },
};

const EXEMPTION_CREDIT: Record<number, number> = { 2025: 256, 2024: 249 };
const CREDIT_AGI_LIMIT: Record<FilingStatus, number> = { single: 100_000, mfs: 100_000, mfj: 200_000, hoh: 200_000 };

/** Oregon lets a filer subtract federal income tax, up to a maximum that falls in steps as AGI rises. */
export const federalTaxSubtractionLimit = (year: number, filingStatus: FilingStatus, agi: number): number => {
  const table = SUBTRACTION[year];
  if (agi < table.start[filingStatus]) return table.maximum[filingStatus];
  const steps = Math.floor((agi - table.start[filingStatus]) / table.width[filingStatus]) + 1;
  return Math.max(0, table.maximum[filingStatus] - steps * table.step[filingStatus]);
};

/**
 * Oregon subtracts the standard deduction and federal income tax. The exemption credit covers the filer
 * and a spouse on a joint return, and is $0 once federal AGI is over the limit. Dependents, age, and
 * blindness are not modelled. Oregon's 2025 return also ties to the federal code as of December 31, 2023.
 */
export const OREGON: StateRules = {
  code: 'OR',
  name: 'Oregon',
  years: [OR_2025, OR_2024],
  taxesInStateMuniInterest: false,
  taxesOutOfStateMuniInterest: true,
  surcharges: () => [],
  deduction: ({ filingStatus, tables, federalAgi, federalIncomeTax }) =>
    tables.standardDeduction[filingStatus] +
    Math.min(federalIncomeTax, federalTaxSubtractionLimit(tables.year, filingStatus, federalAgi)),
  credit: ({ filingStatus, tables, federalAgi }) =>
    federalAgi > CREDIT_AGI_LIMIT[filingStatus] ? 0 : EXEMPTION_CREDIT[tables.year] * (filingStatus === 'mfj' ? 2 : 1),
};
