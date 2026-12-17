import type { ClassifiedIncome } from '../income';
import { computeJurisdiction, type Jurisdiction } from '../jurisdiction';
import { bracketsToBands } from '../engine';
import { ORDINARY_SOURCES, INVESTMENT_SOURCES, type JurisdictionResult, type TaxInput } from '../types';
import { stateTablesFor } from './index';
import type { StateRules, StateYearTables } from './types';

const amount = (n: number): number => (Number.isFinite(n) ? Math.max(0, n) : 0);

/**
 * The income a state taxes: the federal figures with Treasury interest removed and any municipal
 * interest the state taxes added as ordinary interest. A state with no preferential ladder folds
 * capital gains into ordinary income inside `computeJurisdiction`.
 */
function stateIncome(income: ClassifiedIncome, input: TaxInput, rules: StateRules): ClassifiedIncome {
  const taxedMuni =
    (rules.taxesInStateMuniInterest ? amount(input.inStateMuniInterest) : 0) +
    (rules.taxesOutOfStateMuniInterest ? amount(input.outOfStateMuniInterest) : 0);
  const amounts = { ...income.amounts, treasuryInterest: 0, interest: income.amounts.interest + taxedMuni };
  const ordinaryIncome = ORDINARY_SOURCES.reduce((sum, source) => sum + amounts[source], 0);
  return {
    ...income,
    amounts,
    ordinaryIncome,
    totalIncome: ordinaryIncome + income.preferentialIncome,
    netInvestmentIncome: INVESTMENT_SOURCES.reduce((sum, source) => sum + amounts[source], 0),
  };
}

function stateJurisdiction(rules: StateRules, input: TaxInput, tables: StateYearTables): Jurisdiction {
  return {
    key: rules.code,
    ordinaryBands: bracketsToBands(tables.ordinaryBrackets[input.filingStatus]),
    deduction: tables.standardDeduction[input.filingStatus],
    capitalLossLimit: input.filingStatus === 'mfs' ? 1500 : 3000,
    surcharges: rules.surcharges(input.filingStatus, tables),
  };
}

/** Run the federal-classified income through one state's rules. */
export function computeState(
  rules: StateRules,
  input: TaxInput,
  federalIncome: ClassifiedIncome,
): { result: JurisdictionResult; tablesYear: number } {
  const tables = stateTablesFor(rules, input.taxYear);
  const result = computeJurisdiction(stateJurisdiction(rules, input, tables), stateIncome(federalIncome, input, rules));
  return { result, tablesYear: tables.year };
}
