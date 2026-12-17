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
}
