import { afterEach, describe, it, expect, vi } from 'vitest';
import { loadScenarios, saveScenarios } from './storage';
import { saveScenario } from './scenarios';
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

describe('scenario storage', () => {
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
    saveScenarios(saveScenario({}, 'Plan', form));
    expect(loadScenarios()).toEqual({ Plan: form });
  });

  it('returns no scenarios when nothing is stored', () => {
    stubLocalStorage();
    expect(loadScenarios()).toEqual({});
  });

  it('returns no scenarios for unreadable or non-object data', () => {
    const store = stubLocalStorage();
    for (const raw of ['not json', 'null', '"text"', '[1]']) {
      store.set(SCENARIOS_KEY, raw);
      expect(loadScenarios()).toEqual({});
    }
  });

  it('drops an entry that is not a usable form and keeps the others', () => {
    const store = stubLocalStorage();
    store.set(
      SCENARIOS_KEY,
      JSON.stringify({ Good: encodeForm(DEFAULT_FORM), WrongVersion: 'v=9&wages=1', NotText: 5, Missing: null }),
    );
    expect(Object.keys(loadScenarios())).toEqual(['Good']);
  });

  it('replaces a bad field of a stored form with its default', () => {
    const store = stubLocalStorage();
    store.set(SCENARIOS_KEY, JSON.stringify({ Edited: 'v=1&filing=bogus&state=ZZ&wages=abc&y=1800' }));
    expect(loadScenarios().Edited).toEqual(DEFAULT_FORM);
  });

  it('does not throw when storage fails', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('quota');
      },
    });
    expect(loadScenarios()).toEqual({});
    expect(() => saveScenarios({ A: DEFAULT_FORM })).not.toThrow();
  });

  it.each(['__proto__', 'constructor', 'toString'])('round-trips a scenario named %s', (name) => {
    stubLocalStorage();
    saveScenarios(saveScenario({}, name, DEFAULT_FORM));
    expect(Object.keys(loadScenarios())).toEqual([name]);
  });
});
