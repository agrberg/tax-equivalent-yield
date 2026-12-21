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

`calculateTax(input)` returns a `TaxResult` with `federal`, `state`, and `local` side by side. The solver depends on three behaviours, each described in [ledger-tax's ARCHITECTURE.md](https://github.com/agrberg/ledger-tax/blob/main/ARCHITECTURE.md):

- [Interest types](https://github.com/agrberg/ledger-tax/blob/main/ARCHITECTURE.md#interest-types): Treasury interest is never taxed by a state, and a state taxes municipal interest by its own flags. Municipal interest never reaches federal income or the NIIT base.
- [Typed local rate](https://github.com/agrberg/ledger-tax/blob/main/ARCHITECTURE.md#typed-local-rate): the city or school rate box applies to taxable interest only. The box shows only in states without a locality list; where New York City or Maryland counties are listed, the list is the local tax and a typed rate is ignored, so the two never add.
- [State tables](https://github.com/agrberg/ledger-tax/blob/main/ARCHITECTURE.md#states-srctaxstates): a year older than every state table uses the oldest table. The result reports `stateTablesYear`, and the UI shows a note when it differs from the chosen year.

A change to the engine, the tables, or a state is made in ledger-tax, tagged, and taken here by bumping the pin in `package.json`. [Adding a state](https://github.com/agrberg/ledger-tax/blob/main/ARCHITECTURE.md#adding-a-state) is done there too.

## Solver (`src/tey/equivalentYield.ts`)

`equivalentYields({ profile, holding, anchor })` returns the yield that each product needs to leave the same after-tax dollars as the anchor product.

- **Tax on interest.** `taxOnInterest` runs `calculateTax` twice, with and without the interest, and takes the difference by jurisdiction. Brackets, NIIT, and surcharges all count.
- **Solving.** The after-tax dollars rise with the yield. `solveYield` finds the matching yield by bisection (100 iterations, yield in 0 through 1). A closed form `y / (1 - rate)` fixes the rate. It misses the brackets that extra interest crosses.
- **CD.** A CD is quoted as a compounded yield. The solver converts it to a bond yield with two semiannual coupons a year.
- **Output.** Each `EquivalentYield` carries the tax in dollars and as a share of the interest, split into federal, state, and local.

## UI and persistence (`src/`)

- `formState.ts` holds `FormState`, `DEFAULT_FORM`, and the hash codec. `encodeForm` writes `v=1` plus one parameter for each field. `decodeForm` falls back to the default for each field that is missing or invalid. A missing or different version returns null.
- `App.tsx` reads the hash once at start with `parseFormHash(window.location.hash) ?? DEFAULT_FORM`. "Copy link" writes the origin, the path, and `encodeForm(form)` to the clipboard.
- `scenarioStore.ts` stores each scenario as its share-link text under `tax-equivalent-yield:saved:v1`, using `localScenarioStore` from `ledger-kit`. Loading decodes each entry with `decodeForm`, so an edited or stale entry takes defaults and an unusable entry is dropped. `ScenarioManager` from `ledger-kit` owns the save, load, update, rename, and delete flow, with its confirmation dialogs in the kit's `Modal`.
- The four number boxes are the kit's `NumberInput` with a `$` prefix or a `%` suffix, so the labels carry no units. `FormState` keeps their text, and `numberFromText` and `textFromNumber` in `formState.ts` convert at the box, so a share link and a cleared box behave as before.
- The "Max rate" box replaces the wages with `HIGHEST_RATE_WAGES` ($100,000,000).
- The look comes from the `ledger-kit` package: paper-and-ink tokens, plain CSS classes (`.part-header`, `.field`, `.ledger-table`, `.button`, `.dialog`), and a few React components (`SiteHeader`, `PartHeader`, `Field`, `NumberInput`, `ThemeToggle`). `src/index.css` imports it after Tailwind, and `vite.config.ts` adds its plugin. The plugin links `theme-init.js` from the head, so a saved light or dark choice applies before the first paint with no inline script.

## Conventions

- **Tests through public entry points.** Solver tests call `equivalentYields`. Test files sit next to the source file.
- **Named regex constants** in `src/formState.ts`.

## Known limits

The README lists what the engine does not model. The unverified citations are in the `source` strings of the no-income-tax states and of the New Hampshire file in ledger-tax.
