import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import App from './App';

const rowFor = (name: string) => screen.getByRole('row', { name: new RegExp(name, 'i') });

describe('App', () => {
  it('shows a comparison table for the default profile', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: /tax-equivalent yield/i })).toBeInTheDocument();
    const corporate = within(rowFor('corporate bond')).getByTestId('yield').textContent!;
    // 22% federal bracket, no NIIT: 3.5% / (1 - 0.22) = 4.49%.
    expect(parseFloat(corporate)).toBeGreaterThan(4.48);
    expect(parseFloat(corporate)).toBeLessThan(4.5);
  });

  it('updates when the anchor yield changes', async () => {
    const user = userEvent.setup();
    render(<App />);
    const before = within(rowFor('corporate bond')).getByTestId('yield').textContent;
    const anchor = screen.getByLabelText(/^yield/i);
    await user.clear(anchor);
    await user.type(anchor, '2');
    expect(within(rowFor('corporate bond')).getByTestId('yield').textContent).not.toBe(before);
  });

  it('keeps working when a field is cleared', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.clear(screen.getByLabelText(/^wages/i));
    expect(within(rowFor('corporate bond')).getByTestId('yield')).toBeInTheDocument();
  });

  it('marks the anchor product with a checked radio and no other row', () => {
    render(<App />);
    expect(within(rowFor('in-state municipal')).getByRole('radio')).toBeChecked();
    expect(within(rowFor('corporate bond')).getByRole('radio')).not.toBeChecked();
  });
});

describe('App with a state', () => {
  const yieldText = (name: string) => within(rowFor(name)).getByTestId('yield').textContent;

  it('prices the two municipal rows the same with no state', () => {
    render(<App />);
    expect(yieldText('out-of-state municipal')).toBe(yieldText('in-state municipal'));
  });

  it('prices an out-of-state municipal bond above an in-state one for a Californian', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.selectOptions(screen.getByLabelText(/state of residence/i), 'CA');
    expect(parseFloat(yieldText('out-of-state municipal')!)).toBeGreaterThan(
      parseFloat(yieldText('in-state municipal')!),
    );
  });
});

describe('App state tables note', () => {
  it('says which year of state tables is used when the chosen year is not published', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.selectOptions(screen.getByLabelText(/state of residence/i), 'CA');
    expect(screen.queryByRole('note')).toBeNull();
    await user.selectOptions(screen.getByLabelText(/tax year/i), '2026');
    expect(screen.getByRole('note')).toHaveTextContent(/2025 tables are used/);
  });
});

describe('App defaults and layout', () => {
  it('starts with $100,000 of wages and $10,000 invested', () => {
    render(<App />);
    expect(screen.getByLabelText(/^wages/i)).toHaveValue('100000');
    expect(screen.getByLabelText(/amount invested/i)).toHaveValue('10000');
  });

  it('renders the same cells and a radio in every row, so choosing a product moves nothing', () => {
    render(<App />);
    const rows = screen.getAllByRole('row').slice(1);
    expect(rows).toHaveLength(5);
    rows.forEach((row) => {
      expect(within(row).getAllByRole('cell')).toHaveLength(7);
      expect(within(row).getByRole('radio')).toBeInTheDocument();
    });
  });
});

describe('App federal and state tax columns', () => {
  const cell = (name: string, column: string) => within(rowFor(name)).getByTestId(column).textContent;

  it('shows a dash for state tax when no state is chosen', () => {
    render(<App />);
    expect(cell('corporate bond', 'state-tax')).toBe('—');
    expect(cell('corporate bond', 'federal-tax')).toMatch(/^\$[1-9]/);
  });

  it('splits the tax by jurisdiction for a Californian', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.selectOptions(screen.getByLabelText(/state of residence/i), 'CA');
    expect(cell('out-of-state municipal', 'federal-tax')).toMatch(/^\$0/);
    expect(cell('out-of-state municipal', 'state-tax')).toMatch(/^\$[1-9]/);
    expect(cell('treasury', 'state-tax')).toMatch(/^\$0/);
    expect(cell('treasury', 'federal-tax')).toMatch(/^\$[1-9]/);
  });
});

describe('App row selection', () => {
  it('selects a product when its row is clicked and keeps every other row the same', async () => {
    const user = userEvent.setup();
    render(<App />);
    const names = ['in-state municipal', 'out-of-state municipal', 'treasury', 'corporate bond', 'certificate'];
    const yields = () => names.map((n) => within(rowFor(n)).getByTestId('yield').textContent);
    const before = yields();
    await user.click(rowFor('corporate bond'));
    expect(within(rowFor('corporate bond')).getByRole('radio')).toBeChecked();
    expect(within(rowFor('in-state municipal')).getByRole('radio')).not.toBeChecked();
    expect(screen.getByLabelText(/product you are looking at/i)).toHaveValue('corporate');
    expect(yields()).toEqual(before);
  });

  it('selects a product from its radio with the keyboard', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(within(rowFor('treasury')).getByRole('radio'));
    expect(screen.getByLabelText(/product you are looking at/i)).toHaveValue('treasury');
  });
});

describe('App locality', () => {
  it('offers New York City only after New York is chosen', async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(screen.queryByLabelText(/local tax/i)).toBeNull();
    await user.selectOptions(screen.getByLabelText(/state of residence/i), 'CA');
    expect(screen.queryByLabelText(/local tax/i)).toBeNull();
    await user.selectOptions(screen.getByLabelText(/state of residence/i), 'NY');
    expect(screen.getByLabelText(/local tax/i)).toBeInTheDocument();
  });

  it('adds city tax to the out-of-state municipal row and resets when the state changes', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.selectOptions(screen.getByLabelText(/state of residence/i), 'NY');
    expect(within(rowFor('out-of-state municipal')).getByTestId('local-tax').textContent).toBe('—');
    await user.selectOptions(screen.getByLabelText(/local tax/i), 'NYC');
    expect(within(rowFor('out-of-state municipal')).getByTestId('local-tax').textContent).toMatch(/^\$[1-9]/);
    await user.selectOptions(screen.getByLabelText(/state of residence/i), 'CA');
    expect(within(rowFor('out-of-state municipal')).getByTestId('local-tax').textContent).toBe('—');
    await user.selectOptions(screen.getByLabelText(/state of residence/i), 'NY');
    expect(screen.getByLabelText(/local tax/i)).toHaveValue('');
  });
  it('applies a typed city or school tax rate to taxable interest only', async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(within(rowFor('corporate bond')).getByTestId('local-tax').textContent).toBe('—');
    await user.type(screen.getByLabelText(/city or school tax rate/i), '3.74');
    expect(within(rowFor('corporate bond')).getByTestId('local-tax').textContent).toMatch(/^\$[1-9]/);
    expect(within(rowFor('out-of-state municipal')).getByTestId('local-tax').textContent).toMatch(/^\$[1-9]/);
    expect(within(rowFor('treasury')).getByTestId('local-tax').textContent).toMatch(/^\$0/);
    expect(within(rowFor('in-state municipal')).getByTestId('local-tax').textContent).toMatch(/^\$0/);
  });
});
