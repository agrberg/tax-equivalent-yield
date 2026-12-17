import { useMemo, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { FILING_STATUS_LABELS, FILING_STATUSES } from '@/tax/filingStatus';
import { formatCurrency, formatPercent } from '@/tax/format';
import { calculateTax } from '@/tax/calculate';
import { normalizeInput } from '@/tax/input';
import type { FilingStatus, TaxInput } from '@/tax/types';
import { AVAILABLE_YEARS } from '@/tax/years';
import { STATE_CODES, STATES, isStateCode, type StateCode } from '@/tax/states';
import { equivalentYields, PRODUCT_KINDS, type ProductKind } from '@/tey/equivalentYield';

const PRODUCT_LABELS: Record<ProductKind, string> = {
  inStateMuni: 'In-state municipal bond',
  outOfStateMuni: 'Out-of-state municipal bond',
  treasury: 'Treasury / agency bond',
  corporate: 'Corporate bond',
  cd: 'Certificate of deposit (CD)',
};

const selectClass =
  'h-9 w-full rounded-md border border-input bg-transparent px-3 text-base shadow-xs md:text-sm dark:bg-input/30';

/** Reads a typed amount; anything that is not a number counts as 0 so a cleared field never breaks the page. */
const parseNumber = (text: string): number => {
  const value = Number(text.replace(/[^0-9.]/g, ''));
  return Number.isFinite(value) ? value : 0;
};

export default function App() {
  const [filingStatus, setFilingStatus] = useState<FilingStatus>('single');
  const [taxYear, setTaxYear] = useState(2025);
  const [state, setState] = useState<StateCode | null>(null);
  const [wages, setWages] = useState('250000');
  const [holding, setHolding] = useState('1000000');
  const [anchorKind, setAnchorKind] = useState<ProductKind>('inStateMuni');
  const [anchorYield, setAnchorYield] = useState('3.5');

  const { rows, stateTablesYear } = useMemo(() => {
    const profile: TaxInput = normalizeInput({
      filingStatus,
      taxYear,
      state,
      deduction: null,
      wages: parseNumber(wages),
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
        holding: parseNumber(holding),
        anchor: { kind: anchorKind, yield: parseNumber(anchorYield) / 100 },
      }),
    };
  }, [filingStatus, taxYear, state, wages, holding, anchorKind, anchorYield]);

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-6 p-6">
      <header>
        <h1 className="text-2xl font-semibold">Tax-equivalent yield calculator</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          The yield each product needs to leave the same after-tax dollars, from the tax on your actual holding. Federal
          tax only for now.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Your situation</CardTitle>
          <CardDescription>Everything is computed in your browser. Nothing is sent anywhere.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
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
              onChange={(e) => setState(isStateCode(e.target.value) ? e.target.value : null)}
            >
              <option value="">None (federal tax only)</option>
              {STATE_CODES.map((code) => (
                <option key={code} value={code}>
                  {STATES[code].name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="wages">Wages ($)</Label>
            <Input id="wages" inputMode="decimal" value={wages} onChange={(e) => setWages(e.target.value)} />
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
            Each row is the yield that leaves the same dollars after federal tax as your product.
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-2 pr-4 font-medium">Product</th>
                <th className="py-2 pr-4 text-right font-medium">Yield needed</th>
                <th className="py-2 pr-4 text-right font-medium">Tax on interest</th>
                <th className="py-2 pr-4 text-right font-medium">Blended tax rate</th>
                <th className="py-2 text-right font-medium">After-tax yield</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.kind} className={row.kind === anchorKind ? 'bg-muted/50' : undefined}>
                  <td className="py-2 pr-4">
                    {PRODUCT_LABELS[row.kind]}
                    {row.kind === anchorKind && (
                      <span className="ml-2 rounded bg-primary px-1.5 py-0.5 text-xs text-primary-foreground">
                        Your product
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-4 text-right font-medium tabular-nums" data-testid="yield">
                    {formatPercent(row.yield, 2)}
                  </td>
                  <td className="py-2 pr-4 text-right tabular-nums">{formatCurrency(row.taxOnInterest)}</td>
                  <td className="py-2 pr-4 text-right tabular-nums">{formatPercent(row.blendedTaxRate, 1)}</td>
                  <td className="py-2 text-right tabular-nums">{formatPercent(row.afterTaxYield, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </main>
  );
}
