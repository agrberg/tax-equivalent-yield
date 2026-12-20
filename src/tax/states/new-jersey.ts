import { ladder } from './ladder';
import type { StateRules, StateYearTables } from './types';

const NJ_RATES = [0.014, 0.0175, 0.035, 0.05525, 0.0637, 0.0897, 0.1075];

const NJ_1040I_2025 = 'NJ Division of Taxation, 2025 NJ-1040 instructions (Tax Rate Schedules, Table A and Table B)';
const NJ_1040I_2024 = 'NJ Division of Taxation, 2024 NJ-1040 instructions (Tax Rate Schedules, Table A and Table B)';

// Table A: single and married/CU filing separately. Table B: joint, qualifying surviving spouse, and
// head of household. The 2024 and 2025 schedules are identical.
const tableA = ladder(NJ_RATES, [0, 20000, 35000, 40000, 75000, 500000, 1000000]);
const tableB = ladder(
  [0.014, 0.0175, 0.0245, 0.035, 0.05525, 0.0637, 0.0897, 0.1075],
  [0, 20000, 50000, 70000, 80000, 150000, 500000, 1000000],
);

/**
 * New Jersey has no standard deduction. Its $1,000 personal exemption for the filer, and for a spouse
 * on a joint return, is modelled as the deduction. Age, blindness, veteran, and dependent exemptions
 * are not modelled.
 */
const exemptions = { single: 1000, mfs: 1000, hoh: 1000, mfj: 2000 };

const njYear = (year: number, source: string): StateYearTables => ({
  year,
  source,
  ordinaryBrackets: { single: tableA, mfs: tableA, mfj: tableB, hoh: tableB },
  standardDeduction: exemptions,
});

export const NEW_JERSEY: StateRules = {
  code: 'NJ',
  name: 'New Jersey',
  years: [njYear(2025, NJ_1040I_2025), njYear(2024, NJ_1040I_2024)],
  taxesInStateMuniInterest: false,
  taxesOutOfStateMuniInterest: true,
  surcharges: () => [],
};
