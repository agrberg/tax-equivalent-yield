# tax-equivalent-yield

A client-side tax-equivalent yield (TEY) calculator. It answers one question: after tax, which bond pays more? It compares in-state municipal bonds, out-of-state municipal bonds, Treasury and agency bonds, corporate bonds, and CDs.

Fidelity's calculator applies one bracket rate to one number. This calculator computes the tax on the actual holding, return by return, for federal, state, and local tax. The rate is blended over the full holding. It includes the 3.8% net investment income tax (NIIT) on taxable interest.

Example: single filer, 2025, $250,000 wages, $50,000 of interest, 3.5% in-state muni. A bracket lookup (35%) gives a TEY of 5.38%. The blended rate (37.8%) gives 5.63%.

Everything runs in the browser. There is no backend and no network call.

## What the calculator does

- Takes filing status, tax year (2019 to 2026), wages, state, locality, an optional city or school tax rate, the amount invested, and one product with its yield.
- Shows the yield that each other product needs to leave the same after-tax dollars. Each row shows the federal, state, and local tax on the interest and the total tax rate.
- Click a row to make that product the one you enter a yield for.
- "Max rate" assumes $100,000,000 of wages.
- "Copy link" writes the form to the URL hash. Opening that link fills the form.
- Saved scenarios keep named forms in this browser (`localStorage`). You can save, load, update, rename, and delete them.

## How a rate is computed

For each product, the engine runs the whole return with and without the interest. The extra tax is the tax on the interest. The solver then finds the taxable yield that leaves the same after-tax dollars as the anchor product, by bisection on the yield. It does not use `1 / (1 - rate)`.

- Treasury interest is exempt from state tax in every state (31 U.S.C. § 3124).
- Municipal interest is exempt from federal tax. A state taxes or exempts it by its own rules. Most states exempt their own bonds and tax other states' bonds.
- A state is a `Jurisdiction` with no capital-gains ladder, built from per-state rules in `ledger-tax` (`src/tax/states/`).
- The local tax rate box applies to taxable interest only. It adds to a modelled locality.

## States

Modelled: CA, IL, MA, MD (22 flat counties and Anne Arundel), MN, NH, NJ, NY (with New York City), OR, PA, VA.

No state income tax: AK, FL, NV, SD, TN, TX, WA, WY.

Any other state or locality: type a rate into the city or school tax box.

Each state file cites the form or page that each figure comes from. For years that a state file does not list, the form uses the nearest table and shows a note.

## What it does not model

- Bond prices, yield to maturity, and yield to worst. The yields are inputs.
- Alternative minimum tax. Interest from private-activity munis can be subject to it.
- Social Security taxation and Medicare premium surcharges that muni interest can cause.
- Credits (other than the Oregon exemption credit) and itemized deductions.
- Washington's capital gains excise tax, state loss rules for NJ and PA, Massachusetts short-term gains, and the Maryland itemized phase-out.
- Frederick County, Maryland. Its income-band rate does not fit the bracket model. Type its rate into the city or school tax box.
- Annuity columns that Fidelity shows.

Citations that are not checked against a primary source: AK, NV, SD, TN, TX, WA, and WY (the source lines say so), and the New Hampshire exemption for 2020 to 2022. This is not tax advice.

## Where things live

| Path                                 | Role                                                                                                                                    |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| `ledger-tax` `src/tax/`              | Tax engine, installed from a git tag. No React, no DOM.                                                                                 |
| `ledger-tax` `src/tax/states/`       | One file per state, plus the shared framework (`types.ts`, `compute.ts`, `ladder.ts`) and the state registry (`index.ts`).              |
| `ledger-tax` `src/tax/years/`        | Federal tables. [`docs/sources.md`](https://github.com/agrberg/ledger-tax/blob/main/docs/sources.md) says where each figure comes from. |
| `src/tey/`                           | The yield solver.                                                                                                                       |
| `src/formState.ts`                   | The form model and the URL hash codec.                                                                                                  |
| `src/scenarios.ts`, `src/storage.ts` | Named scenarios and their `localStorage` persistence.                                                                                   |
| `src/App.tsx`                        | The form and the comparison table.                                                                                                      |
| `src/components/`                    | Saved-scenario list and manager, and the native-dialog `Modal`.                                                                         |

## Theme

The page uses the paper-and-ink `ledger-kit` package, which has a light and a dark theme. The header toggle switches between them and remembers the choice in `localStorage`. With no saved choice, the page follows the system setting.

## Tax engine

The tax engine, year tables and state rules come from [agrberg/ledger-tax](https://github.com/agrberg/ledger-tax), which this app installs from a git tag. That repo documents where each figure comes from.

## Commands

```bash
npm run dev            # Dev server
npm run build          # Type-check + production build
npm run lint           # oxlint
npm run format:check   # Prettier check
npm test               # Vitest
npm run e2e            # Playwright smoke tests
npm run e2e:a11y       # Playwright axe accessibility scan (informational in CI)
npm run check          # format:check, lint, build, and test
npm run all            # check, then e2e and e2e:a11y
```

The Node version is pinned in `.tool-versions`.
