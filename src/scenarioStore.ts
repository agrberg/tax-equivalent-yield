import { localScenarioStore } from 'ledger-kit';
import { decodeForm, encodeForm, type FormState } from './formState';

/** Each scenario is stored as its share link text, so loading checks it with the same decoder as a share link. */
export const scenarioStore = localScenarioStore<FormState>({
  key: 'tax-equivalent-yield:saved:v1',
  encode: encodeForm,
  decode: (stored) => (typeof stored === 'string' ? decodeForm(stored) : null),
});
