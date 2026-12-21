import { isFilingStatus } from 'ledger-tax/tax/filingStatus';
import { isStateCode, localityRulesFor, stateRulesFor, type StateCode } from 'ledger-tax/tax/states';
import type { FilingStatus } from 'ledger-tax/tax/types';
import { isSupportedTaxYear } from 'ledger-tax/tax/years';
import { PRODUCT_KINDS, type ProductKind } from './tey/equivalentYield';

/** Everything the form holds. Amounts stay text so a half-typed number is not rewritten under the cursor. */
export interface FormState {
  filingStatus: FilingStatus;
  taxYear: number;
  state: StateCode | null;
  locality: string | null;
  /** The typed city or school tax rate, in percent. */
  localRate: string;
  wages: string;
  holding: string;
  anchorKind: ProductKind;
  anchorYield: string;
  highestRates: boolean;
}

export const DEFAULT_FORM: FormState = {
  filingStatus: 'single',
  taxYear: 2025,
  state: null,
  locality: null,
  localRate: '',
  wages: '100000',
  holding: '10000',
  anchorKind: 'inStateMuni',
  anchorYield: '3.5',
  highestRates: false,
};

/** Wages assumed when the filer asks for the highest rates: above every bracket and surtax threshold, including the $25,000,000 New York bracket. */
export const HIGHEST_RATE_WAGES = 100_000_000;

const NON_AMOUNT_CHARACTERS = /[^0-9.]/g;
const MAX_AMOUNT_TEXT_LENGTH = 15;
const SHARE_VERSION = '1';
const LEADING_HASH = /^#/;

/** Reads typed text as a number. Anything that is not a number counts as 0, so a cleared field never breaks the page. */
export const parseAmount = (text: string): number => {
  const value = Number(text.replace(NON_AMOUNT_CHARACTERS, ''));
  return Number.isFinite(value) ? value : 0;
};

/** The number a text field holds, or null while it is blank. It lets a NumberInput sit over text state. */
export const numberFromText = (text: string): number | null => (text === '' ? null : parseAmount(text));

export const textFromNumber = (value: number | null): string => (value === null ? '' : String(value));

export const profileWages = (form: FormState): number =>
  form.highestRates ? HIGHEST_RATE_WAGES : parseAmount(form.wages);

/** The share link as readable, versioned parameters. Empty and default-off fields are left out. */
export function encodeForm(form: FormState): string {
  const params = new URLSearchParams();
  params.set('v', SHARE_VERSION);
  params.set('filing', form.filingStatus);
  params.set('y', String(form.taxYear));
  if (form.state) params.set('state', form.state);
  if (form.locality) params.set('local', form.locality);
  if (form.localRate) params.set('lrate', form.localRate);
  params.set('wages', form.wages);
  params.set('amount', form.holding);
  params.set('product', form.anchorKind);
  params.set('yield', form.anchorYield);
  if (form.highestRates) params.set('top', '1');
  return params.toString();
}

/** Digits and a dot only, and a bounded length. Anything else falls back to the default. */
function amountText(raw: string | null, fallback: string): string {
  const cleaned = (raw ?? '').replace(NON_AMOUNT_CHARACTERS, '');
  return cleaned === '' || cleaned.length > MAX_AMOUNT_TEXT_LENGTH ? fallback : cleaned;
}

/**
 * The form from share link parameters, or null when the version is missing or different. A bad field takes its
 * default, so a hand-edited or stale link cannot put an invalid value into the form.
 */
export function decodeForm(encoded: string): FormState | null {
  const params = new URLSearchParams(encoded);
  if (params.get('v') !== SHARE_VERSION) return null;
  const filing = params.get('filing');
  const year = Number(params.get('y'));
  const stateParam = params.get('state');
  const state = isStateCode(stateParam) ? stateParam : null;
  const localParam = params.get('local');
  const product = params.get('product');
  return {
    filingStatus: isFilingStatus(filing) ? filing : DEFAULT_FORM.filingStatus,
    taxYear: isSupportedTaxYear(year) ? year : DEFAULT_FORM.taxYear,
    state,
    locality: localityRulesFor(stateRulesFor(state), localParam) ? localParam : null,
    localRate: amountText(params.get('lrate'), DEFAULT_FORM.localRate),
    wages: amountText(params.get('wages'), DEFAULT_FORM.wages),
    holding: amountText(params.get('amount'), DEFAULT_FORM.holding),
    anchorKind: (PRODUCT_KINDS as readonly string[]).includes(product ?? '')
      ? (product as ProductKind)
      : DEFAULT_FORM.anchorKind,
    anchorYield: amountText(params.get('yield'), DEFAULT_FORM.anchorYield),
    highestRates: params.get('top') === '1',
  };
}

/** The form carried by a URL hash such as `#v=1&filing=mfj`, or null when the hash is empty or unusable. */
export const parseFormHash = (hash: string): FormState | null => decodeForm(hash.replace(LEADING_HASH, ''));
