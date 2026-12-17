import { CALIFORNIA } from './california';
import { isStateCode, type StateCode } from './codes';
import type { StateRules, StateYearTables } from './types';

export { STATE_CODES, isStateCode, type StateCode } from './codes';
export type { StateRules, StateYearTables } from './types';

export const STATES: Record<StateCode, StateRules> = { CA: CALIFORNIA };

export const stateRulesFor = (code: string | null | undefined): StateRules | null =>
  isStateCode(code) ? STATES[code] : null;

/**
 * The newest published tables at or before `year`. A year older than every published table falls
 * back to the oldest one; the caller learns which year it got from `tables.year`.
 */
export function stateTablesFor(rules: StateRules, year: number): StateYearTables {
  return rules.years.find((tables) => tables.year <= year) ?? rules.years[rules.years.length - 1];
}
