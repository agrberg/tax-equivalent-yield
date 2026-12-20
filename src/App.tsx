import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScenarioManager } from '@/components/ScenarioManager';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { FILING_STATUS_LABELS, FILING_STATUSES } from '@/tax/filingStatus';
import { formatCurrency, formatPercent } from '@/tax/format';
import { calculateTax } from '@/tax/calculate';
import { normalizeInput } from '@/tax/input';
import type { FilingStatus, TaxInput } from '@/tax/types';
import { AVAILABLE_YEARS } from '@/tax/years';
import { STATE_CODES, STATES, isStateCode, type StateCode } from '@/tax/states';
import { DEFAULT_FORM, encodeForm, parseAmount, parseFormHash, profileWages, type FormState } from '@/formState';
import { equivalentYields, PRODUCT_KINDS, type EquivalentYield, type ProductKind } from '@/tey/equivalentYield';

const PRODUCT_LABELS: Record<ProductKind, string> = {
  inStateMuni: 'In-state municipal bond',
  outOfStateMuni: 'Out-of-state municipal bond',
  treasury: 'Treasury / agency bond',
  corporate: 'Corporate bond',
  cd: 'Certificate of deposit (CD)',
};

const selectClass =
  'h-9 w-full rounded-md border border-input bg-transparent px-3 text-base shadow-xs md:text-sm dark:bg-input/30';

export default function App() {
  const [initial] = useState<FormState>(() => parseFormHash(window.location.hash) ?? DEFAULT_FORM);
  const [filingStatus, setFilingStatus] = useState<FilingStatus>(initial.filingStatus);
  const [taxYear, setTaxYear] = useState(initial.taxYear);
  const [state, setState] = useState<StateCode | null>(initial.state);
  const [locality, setLocality] = useState<string | null>(initial.locality);
  const [localRate, setLocalRate] = useState(initial.localRate);
  const [wages, setWages] = useState(initial.wages);
  const [holding, setHolding] = useState(initial.holding);
  const [anchorKind, setAnchorKind] = useState<ProductKind>(initial.anchorKind);
  const [anchorYield, setAnchorYield] = useState(initial.anchorYield);
  const [highestRates, setHighestRates] = useState(initial.highestRates);
  const [linkCopied, setLinkCopied] = useState(false);
  const [selectedScenario, setSelectedScenario] = useState<string | null>(null);

  const { rows, stateTablesYear } = useMemo(() => {
    const profile: TaxInput = normalizeInput({
      filingStatus,
      taxYear,
      state,
      locality,
      localRate: parseAmount(localRate) / 100,
      deduction: null,
      wages: profileWages({ ...DEFAULT_FORM, wages, highestRates }),
      retirementIncome: 0,
      interest: 0,
      treasuryInterest: 0,
      nonQualifiedDividends: 0,
      shortTermGains: 0,
      qualifiedDividends: 0,
      longTermGains: 0,
      inStateMuniInterest: 0,
      outOfStateMuniInterest: 0,
    });
    return {
      stateTablesYear: calculateTax(profile).stateTablesYear,
      rows: equivalentYields({
        profile,
        holding: parseAmount(holding),
        anchor: { kind: anchorKind, yield: parseAmount(anchorYield) / 100 },
      }),
    };
  }, [filingStatus, taxYear, state, locality, localRate, wages, highestRates, holding, anchorKind, anchorYield]);

  /** Make a row's product the one you are looking at. Its yield becomes the typed yield, so no other row moves. */
  const localities = state ? STATES[state].localities : undefined;

  const form: FormState = {
    filingStatus,
    taxYear,
    state,
    locality,
    localRate,
    wages,
    holding,
    anchorKind,
    anchorYield,
    highestRates,
  };

  const loadForm = (next: FormState) => {
    setFilingStatus(next.filingStatus);
    setTaxYear(next.taxYear);
    setState(next.state);
    setLocality(next.locality);
    setLocalRate(next.localRate);
    setWages(next.wages);
    setHolding(next.holding);
    setAnchorKind(next.anchorKind);
    setAnchorYield(next.anchorYield);
    setHighestRates(next.highestRates);
  };

  const copyLink = async () => {
    const link = `${window.location.origin}${window.location.pathname}#${encodeForm(form)}`;
    await navigator.clipboard.writeText(link);
    setLinkCopied(true);
  };

  const selectProduct = (row: EquivalentYield) => {
    setSelectedScenario(null);
    setAnchorKind(row.kind);
    setAnchorYield(String(+(row.yield * 100).toFixed(4)));
  };

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-6 p-6">
      <header>
        <h1 className="text-2xl font-semibold">Tax-equivalent yield calculator</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          The yield each product needs to leave the same after-tax dollars, from the tax on your actual holding.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Your situation</CardTitle>
          <CardDescription>Everything is computed in your browser. Nothing is sent anywhere.</CardDescription>
        </CardHeader>
        {/* Any edit leaves the loaded scenario behind, so its highlight goes. Change events bubble to here. */}
        <CardContent className="grid gap-4 sm:grid-cols-2" onChange={() => setSelectedScenario(null)}>
          <div className="flex flex-col gap-2">
            <Label htmlFor="filing-status">Filing status</Label>
            <select
              id="filing-status"
              className={selectClass}
              value={filingStatus}
              onChange={(e) => setFilingStatus(e.target.value as FilingStatus)}
            >
              {FILING_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {FILING_STATUS_LABELS[status]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="tax-year">Tax year</Label>
            <select
              id="tax-year"
              className={selectClass}
              value={taxYear}
              onChange={(e) => setTaxYear(Number(e.target.value))}
            >
              {AVAILABLE_YEARS.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="state">State of residence</Label>
            <select
              id="state"
              className={selectClass}
              value={state ?? ''}
              onChange={(e) => {
                setState(isStateCode(e.target.value) ? e.target.value : null);
                setLocality(null);
              }}
            >
              <option value="">None (federal tax only)</option>
              {STATE_CODES.map((code) => (
                <option key={code} value={code}>
                  {STATES[code].name}
                </option>
              ))}
            </select>
          </div>
          {localities && (
            <div className="flex flex-col gap-2">
              <Label htmlFor="locality">Local tax</Label>
              <select
                id="locality"
                className={selectClass}
                value={locality ?? ''}
                onChange={(e) => setLocality(e.target.value || null)}
              >
                <option value="">None</option>
                {Object.values(localities).map((place) => (
                  <option key={place.code} value={place.code}>
                    {place.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="flex flex-col gap-2">
            <Label htmlFor="local-rate">City or school tax rate (%)</Label>
            <Input
              id="local-rate"
              inputMode="decimal"
              placeholder="0"
              value={localRate}
              onChange={(e) => setLocalRate(e.target.value)}
              aria-describedby="local-rate-hint"
            />
            <p id="local-rate-hint" className="text-xs text-muted-foreground">
              Applies to taxable interest only. Philadelphia residents: 3.74% (2025) applies to some interest. Check
              whether your bond qualifies.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="wages">Wages ($)</Label>
            <Input
              id="wages"
              inputMode="decimal"
              value={wages}
              disabled={highestRates}
              onChange={(e) => setWages(e.target.value)}
            />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={highestRates} onChange={(e) => setHighestRates(e.target.checked)} />
              Use the highest rates (assumes $10,000,000 of wages)
            </label>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="holding">Amount invested ($)</Label>
            <Input id="holding" inputMode="decimal" value={holding} onChange={(e) => setHolding(e.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="anchor-kind">Product you are looking at</Label>
            <select
              id="anchor-kind"
              className={selectClass}
              value={anchorKind}
              onChange={(e) => setAnchorKind(e.target.value as ProductKind)}
            >
              {PRODUCT_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {PRODUCT_LABELS[kind]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="anchor-yield">Yield (%)</Label>
            <Input
              id="anchor-yield"
              inputMode="decimal"
              value={anchorYield}
              onChange={(e) => setAnchorYield(e.target.value)}
            />
          </div>
          <div className="flex items-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                void copyLink();
              }}
            >
              Copy link
            </Button>
            <span role="status" className="ml-3 text-sm text-muted-foreground">
              {linkCopied ? 'Link copied' : ''}
            </span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Saved scenarios</CardTitle>
          <CardDescription>Saved in this browser only.</CardDescription>
        </CardHeader>
        <CardContent>
          <ScenarioManager
            form={form}
            selectedName={selectedScenario}
            onSelectedNameChange={setSelectedScenario}
            onLoad={loadForm}
          />
        </CardContent>
      </Card>

      {state && stateTablesYear !== taxYear && (
        <p role="note" className="text-sm text-muted-foreground">
          {STATES[state].name} has not published {taxYear} tax tables here, so the {stateTablesYear} tables are used.
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Equivalent yields</CardTitle>
          <CardDescription>
            Each row is the yield that leaves the same dollars after tax as the selected product. Click a row to select
            it.
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[40rem] table-fixed text-sm">
            <colgroup>
              <col className="w-[26%]" />
              <col className="w-[12%]" />
              <col className="w-[13%]" />
              <col className="w-[13%]" />
              <col className="w-[13%]" />
              <col className="w-[11%]" />
              <col className="w-[12%]" />
            </colgroup>
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-2 pl-3 pr-4 font-medium">Product</th>
                <th className="py-2 pr-4 text-right font-medium">Yield needed</th>
                <th className="py-2 pr-4 text-right font-medium">Federal tax</th>
                <th className="py-2 pr-4 text-right font-medium">State tax</th>
                <th className="py-2 pr-4 text-right font-medium">Local tax</th>
                <th className="py-2 pr-4 text-right font-medium">Total tax rate</th>
                <th className="py-2 pr-3 text-right font-medium">After-tax yield</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const selected = row.kind === anchorKind;
                return (
                  <tr
                    key={row.kind}
                    onClick={() => selectProduct(row)}
                    className={`cursor-pointer ${selected ? 'bg-primary/10' : 'odd:bg-muted/40 hover:bg-muted/70'}`}
                  >
                    <td className="py-2 pl-3 pr-4">
                      <label className="flex cursor-pointer items-center gap-2">
                        <input
                          type="radio"
                          name="product"
                          aria-label={PRODUCT_LABELS[row.kind]}
                          checked={selected}
                          onChange={() => selectProduct(row)}
                        />
                        <span className={selected ? 'font-medium' : undefined}>{PRODUCT_LABELS[row.kind]}</span>
                      </label>
                    </td>
                    <td className="py-2 pr-4 text-right font-medium tabular-nums" data-testid="yield">
                      {formatPercent(row.yield, 2)}
                    </td>
                    <td className="py-2 pr-4 text-right tabular-nums" data-testid="federal-tax">
                      {formatCurrency(row.federalTax)}
                      <span className="block text-xs text-muted-foreground">
                        {formatPercent(row.federalTaxRate, 1)}
                      </span>
                    </td>
                    <td className="py-2 pr-4 text-right tabular-nums" data-testid="state-tax">
                      {state ? (
                        <>
                          {formatCurrency(row.stateTax)}
                          <span className="block text-xs text-muted-foreground">
                            {formatPercent(row.stateTaxRate, 1)}
                          </span>
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-2 pr-4 text-right tabular-nums" data-testid="local-tax">
                      {locality || parseAmount(localRate) > 0 ? (
                        <>
                          {formatCurrency(row.localTax)}
                          <span className="block text-xs text-muted-foreground">
                            {formatPercent(row.localTaxRate, 1)}
                          </span>
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-2 pr-4 text-right tabular-nums">{formatPercent(row.blendedTaxRate, 1)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{formatPercent(row.afterTaxYield, 2)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <section aria-labelledby="limits-heading" className="text-sm text-muted-foreground">
        <h2 id="limits-heading" className="text-base font-medium text-foreground">
          What this does not model
        </h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Bond prices, calls, and sales. Each product pays its yield and returns principal at maturity.</li>
          <li>The federal alternative minimum tax, which can tax interest on some private-activity municipal bonds.</li>
          <li>Municipal interest that raises the tax on Social Security benefits or Medicare premiums.</li>
          <li>Tax credits and itemized deductions. State and federal tax use the standard deduction.</li>
          <li>
            Local taxes beyond New York City and Maryland counties. Use the city or school tax rate box for others.
          </li>
        </ul>
        <p className="mt-2">This is not tax advice. Check the result against your own return.</p>
      </section>
    </main>
  );
}
