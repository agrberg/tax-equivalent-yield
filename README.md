# tax-equivalent-yield

A client-side tax-equivalent yield (TEY) calculator. It compares tax-exempt municipal bonds with taxable bonds, CDs, and annuities. It computes the tax on the actual holding, return by return, instead of applying one bracket rate.

Status: under construction. See [the design doc](docs/superpowers/specs/2026-12-17-tey-calculator-design.md).

## Origin

`src/tax` starts as a copy of the federal tax engine in [agrberg/tax-visualizer](https://github.com/agrberg/tax-visualizer) at commit `647762c1ad027ebbbc8b695c487d612f9f8a229c`. The two repos change independently. A shared package is a later step, after the state-tax API settles.

## Commands

```bash
npm run dev            # Dev server
npm run build          # Type-check + production build
npm run lint           # oxlint
npm run format:check   # Prettier check
npm test               # Vitest
```

Node 24 is required (pinned in `.tool-versions`).
