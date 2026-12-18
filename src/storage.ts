import { decodeForm, encodeForm, type FormState } from './formState';
import type { Scenarios } from './scenarios';

const SCENARIOS_KEY = 'tax-equivalent-yield:saved:v1';

/** Each scenario is stored as its share link text, so loading checks it with the same decoder as a share link. */
export function loadScenarios(): Scenarios {
  try {
    const raw = localStorage.getItem(SCENARIOS_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const decoded = Object.entries(parsed).map(([name, encoded]): [string, FormState | null] => [
      name,
      typeof encoded === 'string' ? decodeForm(encoded) : null,
    ]);
    return Object.fromEntries(decoded.filter((entry): entry is [string, FormState] => entry[1] !== null));
  } catch {
    return {};
  }
}

export function saveScenarios(scenarios: Scenarios): void {
  try {
    const encoded = Object.entries(scenarios).map(([name, form]) => [name, encodeForm(form)]);
    localStorage.setItem(SCENARIOS_KEY, JSON.stringify(Object.fromEntries(encoded)));
  } catch {
    // Storage can be full or blocked in private browsing. Scenarios then last until the page closes.
  }
}
