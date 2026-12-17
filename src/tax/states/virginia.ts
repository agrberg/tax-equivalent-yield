import { ladder } from './ladder';
import type { StateRules, StateYearTables } from './types';

const VA_760_2025 = 'Virginia Department of Taxation, 2025 Form 760 instructions (rate schedule, deduction, exemption)';
const VA_760_2024 = 'Virginia Department of Taxation, 2024 Form 760 instructions (rate schedule, deduction, exemption)';

// One schedule serves every filing status. The 2024 and 2025 schedules are identical.
const schedule = ladder([0.02, 0.03, 0.05, 0.0575], [0, 3000, 5000, 17000]);

const PERSONAL_EXEMPTION = 930;

/**
 * The table holds the standard deduction plus the $930 personal exemption for the filer, and for a
 * spouse on a joint return. Head of household files as single. Age and blind exemptions are not
 * modelled, and neither is the spouse tax adjustment credit on a joint return.
 */
const virginiaYear = (year: number, source: string, singleStandard: number): StateYearTables => ({
  year,
  source,
  ordinaryBrackets: { single: schedule, mfs: schedule, mfj: schedule, hoh: schedule },
  standardDeduction: {
    single: singleStandard + PERSONAL_EXEMPTION,
    mfs: singleStandard + PERSONAL_EXEMPTION,
    hoh: singleStandard + PERSONAL_EXEMPTION,
    mfj: 2 * singleStandard + 2 * PERSONAL_EXEMPTION,
  },
});

export const VIRGINIA: StateRules = {
  code: 'VA',
  name: 'Virginia',
  years: [virginiaYear(2025, VA_760_2025, 8750), virginiaYear(2024, VA_760_2024, 8500)],
  taxesInStateMuniInterest: false,
  taxesOutOfStateMuniInterest: true,
  surcharges: () => [],
};
