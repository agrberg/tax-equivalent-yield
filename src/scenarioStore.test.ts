import { afterEach, describe, it, expect, vi } from 'vitest';
import { saveScenario } from 'ledger-kit';
import { scenarioStore } from './scenarioStore';
import { DEFAULT_FORM, encodeForm } from './formState';

const SCENARIOS_KEY = 'tax-equivalent-yield:saved:v1';

// Minimal in-memory localStorage for the node test env (no DOM by default).
function stubLocalStorage() {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  return store;
}

afterEach(() => vi.unstubAllGlobals());

describe('scenario store', () => {
  it('round-trips every form field', () => {
    stubLocalStorage();
    const form = {
      ...DEFAULT_FORM,
      filingStatus: 'mfj' as const,
      taxYear: 2024,
      state: 'NY' as const,
      locality: 'NYC',
      localRate: '1.5',
      wages: '250000',
      holding: '50000',
      anchorKind: 'treasury' as const,
      anchorYield: '4.2',
      highestRates: true,
    };
    scenarioStore.save(saveScenario({}, 'Plan', form));
    expect(scenarioStore.load()).toEqual({ Plan: form });
  });

  it('drops an entry that is not a usable form and keeps the others', () => {
    const store = stubLocalStorage();
    store.set(
      SCENARIOS_KEY,
      JSON.stringify({ Good: encodeForm(DEFAULT_FORM), WrongVersion: 'v=9&wages=1', NotText: 5, Missing: null }),
    );
    expect(Object.keys(scenarioStore.load())).toEqual(['Good']);
  });

  it('replaces a bad field of a stored form with its default', () => {
    const store = stubLocalStorage();
    store.set(SCENARIOS_KEY, JSON.stringify({ Edited: 'v=1&filing=bogus&state=ZZ&wages=abc&y=1800' }));
    expect(scenarioStore.load().Edited).toEqual(DEFAULT_FORM);
  });
});
