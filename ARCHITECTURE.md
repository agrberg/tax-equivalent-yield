# Architecture

A single-page React app with no backend. All computation is pure, synchronous, client-side TypeScript. The only I/O is the URL hash, which holds the form for share links, and `localStorage`, which holds saved scenarios. Both stay in the browser.

The code has three layers:

- **[`ledger-tax`](https://github.com/agrberg/ledger-tax)** (source in its `src/tax/`) is a pure tax engine, installed as a git dependency. It has no React and no DOM. It takes a `TaxInput` and returns a `TaxResult`.
- **`src/tey/`** is the yield solver. It calls the engine and returns one `EquivalentYield` for each product.
- **`src/`** is the React UI. It holds the form, calls the solver, and renders the table.

The UI never does tax math. The engine never reads the form.

## System overview

```mermaid
flowchart TB
    user([User])
    hash[("URL hash")]

    subgraph ui["React UI (src/)"]
        app["App.tsx<br/>useState&lt;FormState&gt;"]
        form["formState.ts<br/>encodeForm / parseFormHash"]
    end

    subgraph solver["Yield solver (src/tey/)"]
        eq["equivalentYields()"]
    end

    subgraph engine["Tax engine (ledger-tax) - pure, no React"]
        calc["calculateTax()"]
        fed["federal Jurisdiction"]
        st["state Jurisdiction<br/>+ locality"]
    end

    user -->|edits fields| app
    app <-->|share link| form
    form <--> hash
    app -->|"profile, holding, anchor"| eq
    eq -->|"calculateTax(input), many times"| calc
    calc --> fed
    calc --> st
    eq -->|EquivalentYield per product| app
```

`App` keeps one `FormState`. It builds a `TaxInput` for the filer, then calls `equivalentYields`. The result feeds the comparison table.

## Engine (`ledger-tax`)

Paths in this section are inside the ledger-tax repository.

`calculateTax(input)` runs three steps:

1. `classifyIncome` sorts the input into ordinary and preferential pools.
2. `computeJurisdiction` computes the federal tax: deduction, bracket fills, surcharges (NIIT, Additional Medicare Tax, Social Security, Medicare).
3. If the input names a state, `computeState` computes the state tax and the locality tax. A typed city or school rate adds to the locality tax.

`TaxResult` holds `federal`, `state`, and `local` side by side. Each is a `JurisdictionResult`.

The federal engine, the year tables in `src/tax/years/`, and the state layer are in ledger-tax, together with the source of every figure and the tool that adds a year. A change to any of them is made there, tagged, and taken here by bumping the pin in `package.json`.

### Interest types

`TaxInput` has four interest fields:

| Field                    | Federal                  | State                                                            |
| ------------------------ | ------------------------ | ---------------------------------------------------------------- |
| `interest`               | Taxed. In the NIIT base. | Taxed.                                                           |
| `treasuryInterest`       | Taxed. In the NIIT base. | Never taxed (31 U.S.C. § 3124).                                  |
| `inStateMuniInterest`    | Never taxed.             | Taxed only if the state's `taxesInStateMuniInterest` is true.    |
| `outOfStateMuniInterest` | Never taxed.             | Taxed unless the state's `taxesOutOfStateMuniInterest` is false. |

Municipal interest stays out of `IncomeSource`, so it never reaches federal income, modified adjusted gross income, or the NIIT base. `stateIncome` in `src/tax/states/compute.ts` adds the municipal interest that a state taxes to that state's interest.

### States (`src/tax/states/`)

A state is a `StateRules` object (`types.ts`). It has:

- `years`: `StateYearTables`, newest first. Each has brackets, the standard deduction, and a `source` string that names the form that the figures came from.
- Two muni flags: `taxesInStateMuniInterest` and `taxesOutOfStateMuniInterest`.
- `surcharges`: extra taxes by bracket, such as the California 1% surtax.
- Optional hooks that read a `DeductionContext`: `deduction` (income-dependent deduction), `credit`, and `additionalTax`.
- Optional `localities`: local income taxes that the same state income base feeds (New York City, Maryland counties).

`computeState` turns `StateRules` into a `Jurisdiction` with no preferential ladder, so capital gains fold into ordinary income. A locality taxes the state income after the state deduction.

`tablesForYear` picks the newest table at or before the input year. A year older than every table uses the oldest table. The result reports `stateTablesYear`, and the UI shows a note when it differs from the chosen year.

The registry in `index.ts` maps each `StateCode` to its rules. The 8 states with no income tax share `no-income-tax.ts`.

### Typed local rate

`TaxInput.localRate` is a fraction that `normalizeInput` clamps to 0 through 0.2. `computeTypedLocal` applies it to taxable interest only. Wages, dividends, and gains are out of its base, because the compared products return principal at maturity. With no state chosen, Treasury and in-state muni interest are exempt, and out-of-state muni interest is taxed.

## Solver (`src/tey/equivalentYield.ts`)

`equivalentYields({ profile, holding, anchor })` returns the yield that each product needs to leave the same after-tax dollars as the anchor product.

- **Tax on interest.** `taxOnInterest` runs `calculateTax` twice, with and without the interest, and takes the difference by jurisdiction. Brackets, NIIT, and surcharges all count.
- **Solving.** The after-tax dollars rise with the yield. `solveYield` finds the matching yield by bisection (100 iterations, yield in 0 through 1). A closed form `y / (1 - rate)` fixes the rate. It misses the brackets that extra interest crosses.
- **CD.** A CD is quoted as a compounded yield. The solver converts it to a bond yield with two semiannual coupons a year.
- **Output.** Each `EquivalentYield` carries the tax in dollars and as a share of the interest, split into federal, state, and local.

## UI and persistence (`src/`)

- `formState.ts` holds `FormState`, `DEFAULT_FORM`, and the hash codec. `encodeForm` writes `v=1` plus one parameter for each field. `decodeForm` falls back to the default for each field that is missing or invalid. A missing or different version returns null.
- `App.tsx` reads the hash once at start with `parseFormHash(window.location.hash) ?? DEFAULT_FORM`. "Copy link" writes the origin, the path, and `encodeForm(form)` to the clipboard.
- `scenarios.ts` holds pure functions on a name-to-`FormState` map: save, remove, rename, and list. `storage.ts` stores each scenario as its share-link text under `tax-equivalent-yield:saved:v1`. Loading decodes each entry with `decodeForm`, so an edited or stale entry takes defaults and an unusable entry is dropped. `ScenarioManager` owns the save, load, update, rename, and delete flow and its confirmation dialogs.
- The "Max rate" box replaces the wages with `HIGHEST_RATE_WAGES` ($100,000,000).
- The look comes from the `ledger-kit` package: paper-and-ink tokens, plain CSS classes (`.part-header`, `.field`, `.ledger-table`, `.button`, `.dialog`), and a few React components (`SiteHeader`, `PartHeader`, `Field`, `ThemeToggle`). `src/index.css` imports it after Tailwind, and `vite.config.ts` adds its plugin. The plugin links `theme-init.js` from the head, so a saved light or dark choice applies before the first paint with no inline script.
- `Modal` in `src/components/` wraps a native `<dialog>` opened with `showModal()`. `ScenarioManager` uses it for its confirmations.

## Conventions

- **Newest-first effective dating.** Year tables sort newest first. A lookup returns the first entry at or before the input year.
- **One input sanitizer.** `normalizeInput` in `src/tax/input.ts` clamps and rounds every field.
- **Cited figures.** Each state year table has a `source` string. A figure that has no primary source says so in that string.
- **Tests through public entry points.** State tests call `calculateTax`. Solver tests call `equivalentYields`. Test files sit next to the source file.
- **Named regex constants** in `src/formState.ts`.

## Adding a state

1. Add the code to `STATE_CODES` in `codes.ts`.
2. Create `<state>.ts` with a `StateRules` object. Use a hook only when the state's rule depends on income or on federal tax.
3. Cite the form or page for each year in the `source` string.
4. Register the rules in `STATES` in `index.ts`.
5. Write the test file first. Use a worked example from the state's own instructions, and a case that the state must not tax (for example Treasury interest).
6. Add the state to the list in `README.md`.

## Known limits

The README lists what the engine does not model. The unverified citations are in the `source` strings of the no-income-tax states and of `new-hampshire.ts`.
