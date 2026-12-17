import { AVAILABLE_YEARS } from '../years';
import { ladder } from './ladder';
import type { StateCode } from './codes';
import type { StateRules, StateYearTables } from './types';

const flat = ladder([0], [0]);
const zero = { single: 0, mfs: 0, mfj: 0, hoh: 0 };

/** A state with no tax on wages, interest, dividends, or capital gains has one zero-rate table for every year. */
const noIncomeTaxYears = (source: string): StateYearTables[] =>
  [...AVAILABLE_YEARS]
    .sort((a, b) => b - a)
    .map((year) => ({
      year,
      source,
      ordinaryBrackets: { single: flat, mfs: flat, mfj: flat, hoh: flat },
      standardDeduction: zero,
    }));

const noIncomeTaxState = (code: StateCode, name: string, source: string): StateRules => ({
  code,
  name,
  years: noIncomeTaxYears(source),
  taxesInStateMuniInterest: false,
  taxesOutOfStateMuniInterest: false,
  surcharges: () => [],
});

const UNVERIFIED = 'no personal income tax on wages or interest (primary source not yet checked)';

export const ALASKA = noIncomeTaxState('AK', 'Alaska', `Alaska: ${UNVERIFIED}`);
export const FLORIDA = noIncomeTaxState(
  'FL',
  'Florida',
  'Florida Constitution, Article VII, Section 5(a): no personal income tax on natural persons',
);
export const NEVADA = noIncomeTaxState('NV', 'Nevada', `Nevada: ${UNVERIFIED}`);
export const SOUTH_DAKOTA = noIncomeTaxState('SD', 'South Dakota', `South Dakota: ${UNVERIFIED}`);
export const TENNESSEE = noIncomeTaxState(
  'TN',
  'Tennessee',
  `Tennessee: ${UNVERIFIED}; the Hall income tax on interest and dividends ended with tax year 2020`,
);
export const TEXAS = noIncomeTaxState('TX', 'Texas', `Texas: ${UNVERIFIED}`);
export const WASHINGTON = noIncomeTaxState(
  'WA',
  'Washington',
  `Washington: ${UNVERIFIED}; the capital gains excise tax on large long-term gains is not modelled`,
);
export const WYOMING = noIncomeTaxState('WY', 'Wyoming', `Wyoming: ${UNVERIFIED}`);
