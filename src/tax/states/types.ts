import type { ClassifiedIncome } from '../income';
import type { SurchargeRule } from '../surcharges';
import type { FilingStatus, OrdinaryBracket } from '../types';
import type { StateCode } from './codes';

/** The figures of one state's tax year that change from year to year. */
export interface StateYearTables {
  year: number;
  /** Citation for these figures: the state form or instructions they came from. */
  source: string;
  ordinaryBrackets: Record<FilingStatus, OrdinaryBracket[]>;
  standardDeduction: Record<FilingStatus, number>;
}

/** The figures of one locality's tax year. A locality taxes the same income base as its state. */
export interface LocalityYearTables {
  year: number;
  source: string;
  ordinaryBrackets: Record<FilingStatus, OrdinaryBracket[]>;
}

export interface LocalityRules {
  code: string;
  name: string;
  /** Published years, newest first. */
  years: readonly LocalityYearTables[];
}

/** What a state's deduction and credit rules read. */
export interface DeductionContext {
  filingStatus: FilingStatus;
  tables: StateYearTables;
  /** Federal adjusted gross income: municipal interest is excluded, Treasury interest is included. */
  federalAgi: number;
  /** Federal income tax before the net investment income tax and the payroll surcharges. */
  federalIncomeTax: number;
  /** Treasury interest in federal AGI, which some states leave out of their income tests. */
  treasuryInterest: number;
  /** Net short-term and long-term gains taxed this year, after netting. */
  netCapitalGain: number;
  /** The income this state taxes: Treasury interest removed and the municipal interest the state taxes added as interest. */
  income: ClassifiedIncome;
}

/**
 * One state's rules. A state taxes capital gains as ordinary income unless its rules say otherwise,
 * and never taxes Treasury interest (federal law, 31 U.S.C. § 3124).
 */
export interface StateRules {
  code: StateCode;
  name: string;
  /** Published years, newest first. */
  years: readonly StateYearTables[];
  taxesInStateMuniInterest: boolean;
  taxesOutOfStateMuniInterest: boolean;
  surcharges(filingStatus: FilingStatus, tables: StateYearTables): SurchargeRule[];
  /** Replaces the table's standard deduction when the deduction depends on income or on federal tax. */
  deduction?(context: DeductionContext): number;
  /** A credit against the state's tax. The state's tax cannot go below zero. */
  credit?(context: DeductionContext): number;
  /** A tax on top of the bracket tax and the surcharges. */
  additionalTax?(context: DeductionContext): number;
  /** Local income taxes a resident can add, by locality code. */
  localities?: Readonly<Record<string, LocalityRules>>;
}
