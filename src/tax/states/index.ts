import { CALIFORNIA } from './california';
import { ILLINOIS } from './illinois';
import { ALASKA, FLORIDA, NEVADA, SOUTH_DAKOTA, TENNESSEE, TEXAS, WASHINGTON, WYOMING } from './no-income-tax';
import { MASSACHUSETTS } from './massachusetts';
import { MARYLAND } from './maryland';
import { MINNESOTA } from './minnesota';
import { NEW_HAMPSHIRE } from './new-hampshire';
import { NEW_JERSEY } from './new-jersey';
import { NEW_YORK } from './new-york';
import { OREGON } from './oregon';
import { PENNSYLVANIA } from './pennsylvania';
import { VIRGINIA } from './virginia';
import { isStateCode, type StateCode } from './codes';
import type { LocalityRules, StateRules, StateYearTables } from './types';

export { STATE_CODES, isStateCode, type StateCode } from './codes';
export type { LocalityRules, StateRules, StateYearTables } from './types';

export const STATES: Record<StateCode, StateRules> = {
  AK: ALASKA,
  CA: CALIFORNIA,
  FL: FLORIDA,
  IL: ILLINOIS,
  MA: MASSACHUSETTS,
  MD: MARYLAND,
  MN: MINNESOTA,
  NH: NEW_HAMPSHIRE,
  NJ: NEW_JERSEY,
  NV: NEVADA,
  NY: NEW_YORK,
  OR: OREGON,
  PA: PENNSYLVANIA,
  SD: SOUTH_DAKOTA,
  TN: TENNESSEE,
  TX: TEXAS,
  VA: VIRGINIA,
  WA: WASHINGTON,
  WY: WYOMING,
};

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
