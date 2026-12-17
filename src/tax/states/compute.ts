import type { ClassifiedIncome } from '../income';
import { computeJurisdiction, type Jurisdiction } from '../jurisdiction';
import { bracketsToBands } from '../engine';
import { ORDINARY_SOURCES, INVESTMENT_SOURCES, type JurisdictionResult, type TaxInput } from '../types';
import { localityRulesFor, stateTablesFor, tablesForYear } from './index';
import type { DeductionContext, StateRules, StateYearTables } from './types';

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

function stateJurisdiction(
  rules: StateRules,
  input: TaxInput,
  tables: StateYearTables,
  context: DeductionContext,
): Jurisdiction {
  return {
    key: rules.code,
    ordinaryBands: bracketsToBands(tables.ordinaryBrackets[input.filingStatus]),
    deduction: rules.deduction ? rules.deduction(context) : tables.standardDeduction[input.filingStatus],
    capitalLossLimit: input.filingStatus === 'mfs' ? 1500 : 3000,
    surcharges: rules.surcharges(input.filingStatus, tables),
  };
}

interface Computed {
  result: JurisdictionResult;
  tablesYear: number;
}

/**
 * Run the federal-classified income through one state's rules, and through the chosen locality's
 * rules when there is one. A locality taxes the state's income after the state's own deduction.
 */
export function computeState(
  rules: StateRules,
  input: TaxInput,
  federalIncome: ClassifiedIncome,
  federalIncomeTax: number,
): { state: Computed; local: Computed | null } {
  const tables = stateTablesFor(rules, input.taxYear);
  const income = stateIncome(federalIncome, input, rules);
  const context: DeductionContext = {
    filingStatus: input.filingStatus,
    tables,
    federalAgi: federalIncome.totalIncome,
    federalIncomeTax,
    treasuryInterest: amount(input.treasuryInterest),
    netCapitalGain: income.amounts.shortTermGains + income.amounts.longTermGains,
  };
  const stateSide = stateJurisdiction(rules, input, tables, context);
  const computed = computeJurisdiction(stateSide, income);
  const extraTax = Math.max(0, rules.additionalTax?.(context) ?? 0);
  const credit = Math.min(computed.tax + extraTax, Math.max(0, rules.credit?.(context) ?? 0));
  const state = { result: { ...computed, tax: computed.tax + extraTax - credit }, tablesYear: tables.year };

  const locality = localityRulesFor(rules, input.locality);
  if (!locality) return { state, local: null };
  const localTables = tablesForYear(locality.years, input.taxYear);
  const localSide: Jurisdiction = {
    key: locality.code,
    ordinaryBands: bracketsToBands(localTables.ordinaryBrackets[input.filingStatus]),
    deduction: stateSide.deduction,
    capitalLossLimit: stateSide.capitalLossLimit,
    surcharges: [],
  };
  return { state, local: { result: computeJurisdiction(localSide, income), tablesYear: localTables.year } };
}
