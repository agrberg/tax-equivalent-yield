import { ladder } from './ladder';
import type { StateRules, StateYearTables } from './types';

const PA_40_2025 = 'Pennsylvania Department of Revenue, 2025 PA-40 instructions (tax rate)';
const PA_40_2024 = 'Pennsylvania Department of Revenue, 2024 PA-40 instructions (tax rate)';

// A flat 3.07% with no standard deduction and no personal exemption.
const flat = ladder([0.0307], [0]);
const zero = { single: 0, mfs: 0, mfj: 0, hoh: 0 };

const pennsylvaniaYear = (year: number, source: string): StateYearTables => ({
  year,
  source,
  ordinaryBrackets: { single: flat, mfs: flat, mfj: flat, hoh: flat },
  standardDeduction: zero,
});

/**
 * Pennsylvania taxes interest, dividends, and gains in separate classes at the same rate. It does not
 * let a loss in one class offset another class, and that rule is not modelled.
 */
export const PENNSYLVANIA: StateRules = {
  code: 'PA',
  name: 'Pennsylvania',
  years: [pennsylvaniaYear(2025, PA_40_2025), pennsylvaniaYear(2024, PA_40_2024)],
  taxesInStateMuniInterest: false,
  taxesOutOfStateMuniInterest: true,
  surcharges: () => [],
};
