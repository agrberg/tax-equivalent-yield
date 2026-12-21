import { describe, expect, it } from 'vitest';
import { calculateTax } from 'ledger-tax/tax/calculate';
import { STATE_CODES, type StateCode } from 'ledger-tax/tax/states/codes';
import { makeInput } from 'ledger-tax/tax/testUtils';
import {
  DEFAULT_FORM,
  HIGHEST_RATE_WAGES,
  decodeForm,
  encodeForm,
  numberFromText,
  parseAmount,
  profileWages,
  textFromNumber,
  type FormState,
} from './formState';

const custom: FormState = {
  filingStatus: 'mfj',
  taxYear: 2024,
  state: 'MD',
  locality: 'montgomery',
  localRate: '1.5',
  wages: '250000',
  holding: '75000',
  anchorKind: 'corporate',
  anchorYield: '5.25',
  highestRates: true,
};

describe('share link form state', () => {
  it('round-trips the default form and a custom form', () => {
    expect(decodeForm(encodeForm(DEFAULT_FORM))).toEqual(DEFAULT_FORM);
    expect(decodeForm(encodeForm(custom))).toEqual(custom);
  });

  it('writes a versioned, readable link and leaves out empty fields', () => {
    const params = new URLSearchParams(encodeForm(DEFAULT_FORM));
    expect(params.get('v')).toBe('1');
    expect(params.get('filing')).toBe('single');
    expect(params.has('state')).toBe(false);
    expect(params.has('top')).toBe(false);
  });

  it('rejects a link with a missing or different version', () => {
    expect(decodeForm('filing=single&y=2025')).toBeNull();
    expect(decodeForm('v=2&filing=single&y=2025')).toBeNull();
  });

  it('replaces each bad field with its default and keeps the good ones', () => {
    const form = decodeForm('v=1&filing=bogus&y=1850&state=ZZ&product=gold&wages=abc&amount=%3Cscript%3E&yield=4');
    expect(form).toEqual({ ...DEFAULT_FORM, anchorYield: '4' });
  });

  it('drops a locality that does not belong to the state', () => {
    expect(decodeForm('v=1&state=CA&local=NYC')?.locality).toBeNull();
    expect(decodeForm('v=1&state=NY&local=NYC')?.locality).toBe('NYC');
    expect(decodeForm('v=1&state=NY&local=toString')?.locality).toBeNull();
  });

  it('keeps only digits and a dot in amounts, and rejects an absurdly long one', () => {
    expect(decodeForm('v=1&wages=$1,200.50')?.wages).toBe('1200.50');
    expect(decodeForm(`v=1&wages=${'9'.repeat(40)}`)?.wages).toBe(DEFAULT_FORM.wages);
  });

  it('accepts only the exact value 1 for the highest-rates flag', () => {
    expect(decodeForm('v=1&top=1')?.highestRates).toBe(true);
    expect(decodeForm('v=1&top=0')?.highestRates).toBe(false);
    expect(decodeForm('v=1&top=true')?.highestRates).toBe(false);
  });
});

describe('form amounts', () => {
  it('reads text that is not a number as 0', () => {
    expect(parseAmount('')).toBe(0);
    expect(parseAmount('$1,000')).toBe(1000);
    expect(parseAmount('1.2.3')).toBe(0);
  });

  it('uses the highest-rates wages instead of the typed wages when the flag is on', () => {
    expect(profileWages({ ...DEFAULT_FORM, wages: '50000' })).toBe(50_000);
    expect(profileWages({ ...DEFAULT_FORM, wages: '50000', highestRates: true })).toBe(HIGHEST_RATE_WAGES);
  });
});

describe('HIGHEST_RATE_WAGES', () => {
  const MARGINAL_STEP = 1_000_000;
  const FAR_ABOVE_ANY_BRACKET = 1_000_000_000;
  const stateTaxAt = (state: StateCode, taxYear: 2024 | 2025, wages: number) =>
    calculateTax(makeInput({ state, taxYear, wages })).state?.tax ?? 0;
  const marginalRate = (state: StateCode, taxYear: 2024 | 2025, wages: number) =>
    (stateTaxAt(state, taxYear, wages + MARGINAL_STEP) - stateTaxAt(state, taxYear, wages)) / MARGINAL_STEP;

  it.each(STATE_CODES.flatMap((state) => ([2024, 2025] as const).map((year) => [state, year] as const)))(
    'puts %s %i in its top bracket',
    (state, year) => {
      expect(marginalRate(state, year, HIGHEST_RATE_WAGES)).toBeCloseTo(
        marginalRate(state, year, FAR_ABOVE_ANY_BRACKET),
        6,
      );
    },
  );
});

describe('number text for a NumberInput', () => {
  it('reads blank as null and anything else as a number', () => {
    expect(numberFromText('')).toBeNull();
    expect(numberFromText('0')).toBe(0);
    expect(numberFromText('3.74')).toBe(3.74);
  });

  it('writes null as blank and a number as its shortest text', () => {
    expect(textFromNumber(null)).toBe('');
    expect(textFromNumber(0)).toBe('0');
    expect(textFromNumber(250000)).toBe('250000');
  });

  it('round-trips the text a share link carries', () => {
    for (const text of ['', '100000', '3.74', '4.115']) expect(textFromNumber(numberFromText(text))).toBe(text);
  });
});
