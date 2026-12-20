import type { OrdinaryBracket } from '../types';

/** Brackets from a rate list and the matching "over" amounts of a published rate schedule. */
export const ladder = (rates: readonly number[], mins: readonly number[]): OrdinaryBracket[] =>
  mins.map((min, i) => ({ rate: rates[i], min, max: mins[i + 1] ?? Infinity }));
