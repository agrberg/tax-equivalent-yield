import { ladder } from './ladder';
import type { StateRules, StateYearTables } from './types';

const NH_SOURCE =
  'New Hampshire RSA 77:4 as in force for 2023 (bonds of New Hampshire and its subdivisions are exempt, other bonds are taxed); Form DP-10 line 6 ($2,400 individual, $4,800 joint) on the 2019 and 2023 forms, and in search results for 2024; rates from the Department of Revenue Administration phase-out timeline (repealed for periods beginning after December 31, 2024); the 2020 to 2022 forms are not read';

const NO_TAX_SOURCE = 'New Hampshire has no tax on wages, and the Interest and Dividends Tax is repealed from 2025';

const zero = { single: 0, mfs: 0, mfj: 0, hoh: 0 };

// The exemption is $2,400 for each filer and $4,800 on a joint return.
const EXEMPTION = { single: 2400, mfs: 2400, hoh: 2400, mfj: 4800 };

const taxedYear = (year: number, rate: number): StateYearTables => {
  const flat = ladder([rate], [0]);
  return {
    year,
    source: NH_SOURCE,
    ordinaryBrackets: { single: flat, mfs: flat, mfj: flat, hoh: flat },
    standardDeduction: EXEMPTION,
  };
};

const repealedYear = (year: number): StateYearTables => {
  const flat = ladder([0], [0]);
  return {
    year,
    source: NO_TAX_SOURCE,
    ordinaryBrackets: { single: flat, mfs: flat, mfj: flat, hoh: flat },
    standardDeduction: zero,
  };
};

/**
 * 5% through 2022, 4% in 2023, 3% in 2024, and nothing from 2025. The tax covers interest and dividends only, so
 * the deduction removes every other kind of income from the base, then takes the exemption. Age and disability
 * exemptions are not modelled.
 */
export const NEW_HAMPSHIRE: StateRules = {
  code: 'NH',
  name: 'New Hampshire',
  years: [
    repealedYear(2026),
    repealedYear(2025),
    taxedYear(2024, 0.03),
    taxedYear(2023, 0.04),
    taxedYear(2022, 0.05),
    taxedYear(2021, 0.05),
    taxedYear(2020, 0.05),
    taxedYear(2019, 0.05),
  ],
  taxesInStateMuniInterest: false,
  taxesOutOfStateMuniInterest: true,
  surcharges: () => [],
  deduction({ filingStatus, tables, income }) {
    const { interest, nonQualifiedDividends, qualifiedDividends } = income.amounts;
    const taxedBase = interest + nonQualifiedDividends + qualifiedDividends;
    return income.totalIncome - taxedBase + tables.standardDeduction[filingStatus];
  },
};
