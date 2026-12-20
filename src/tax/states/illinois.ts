import { ladder } from './ladder';
import type { StateRules, StateYearTables } from './types';

const IL_1040_2025 =
  'Illinois Department of Revenue, 2025 Form IL-1040 instructions (rate, Line 10 exemption allowance)';
const IL_1040_2024 =
  'Illinois Department of Revenue, 2024 Form IL-1040 instructions (rate, Line 10 exemption allowance)';

const FLAT_RATE = 0.0495;

// Illinois has no standard deduction. The table holds the exemption allowance (Line 10a), $2,850 per
// person in 2025 and $2,775 in 2024, for the filer and for a spouse on a joint return.
const illinoisYear = (year: number, source: string, perPerson: number): StateYearTables => {
  const flat = ladder([FLAT_RATE], [0]);
  return {
    year,
    source,
    ordinaryBrackets: { single: flat, mfs: flat, mfj: flat, hoh: flat },
    standardDeduction: { single: perPerson, mfs: perPerson, mfj: 2 * perPerson, hoh: perPerson },
  };
};

const ALLOWANCE_CLIFF_AGI = { single: 250_000, mfs: 250_000, hoh: 250_000, mfj: 500_000 };

export const ILLINOIS: StateRules = {
  code: 'IL',
  name: 'Illinois',
  years: [illinoisYear(2025, IL_1040_2025, 2850), illinoisYear(2024, IL_1040_2024, 2775)],
  /** IL-1040 Schedule M subtracts only a short list of Illinois issuers; ordinary Illinois municipal interest is added back. */
  taxesInStateMuniInterest: true,
  taxesOutOfStateMuniInterest: true,
  surcharges: () => [],
  /** The allowance is $0 once federal AGI is over the cliff: $250,000, or $500,000 on a joint return. */
  deduction: ({ filingStatus, tables, federalAgi }) =>
    federalAgi > ALLOWANCE_CLIFF_AGI[filingStatus] ? 0 : tables.standardDeduction[filingStatus],
};
