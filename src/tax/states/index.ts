import { CALIFORNIA } from './california';
import { NEW_JERSEY } from './new-jersey';
import { NEW_YORK } from './new-york';
import { isStateCode, type StateCode } from './codes';
import type { LocalityRules, StateRules, StateYearTables } from './types';

export { STATE_CODES, isStateCode, type StateCode } from './codes';
export type { LocalityRules, StateRules, StateYearTables } from './types';

export const STATES: Record<StateCode, StateRules> = { CA: CALIFORNIA, NJ: NEW_JERSEY, NY: NEW_YORK };

export const stateRulesFor = (code: string | null | undefined): StateRules | null =>
  isStateCode(code) ? STATES[code] : null;

/** The newest table set at or before `year`; a year older than every set falls back to the oldest. */
export function tablesForYear<T extends { year: number }>(newestFirst: readonly T[], year: number): T {
  return newestFirst.find((tables) => tables.year <= year) ?? newestFirst[newestFirst.length - 1];
}

export const stateTablesFor = (rules: StateRules, year: number): StateYearTables => tablesForYear(rules.years, year);

/** A state's locality by code, or null when the state has no such locality. */
export const localityRulesFor = (rules: StateRules | null, code: string | null | undefined): LocalityRules | null =>
  rules?.localities && typeof code === 'string' && Object.hasOwn(rules.localities, code)
    ? rules.localities[code]
    : null;
