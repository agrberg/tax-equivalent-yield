/** States with a rules file. Add a state's code here and register its rules in `./index.ts`. */
export const STATE_CODES = [
  'AK',
  'CA',
  'FL',
  'IL',
  'MA',
  'MD',
  'MN',
  'NH',
  'NJ',
  'NV',
  'NY',
  'OR',
  'PA',
  'SD',
  'TN',
  'TX',
  'VA',
  'WA',
  'WY',
] as const;

export type StateCode = (typeof STATE_CODES)[number];

/** Own-property check, so inherited `Object.prototype` keys such as "toString" are rejected. */
export const isStateCode = (value: unknown): value is StateCode =>
  typeof value === 'string' && (STATE_CODES as readonly string[]).includes(value);
