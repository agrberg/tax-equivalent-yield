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
    expect(parseFloat(corporate)).toBeGreaterThan(5.6);
    expect(parseFloat(corporate)).toBeLessThan(5.7);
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

  it('flags the product that is the anchor', () => {
    render(<App />);
    expect(within(rowFor('in-state municipal')).getByText(/your product/i)).toBeInTheDocument();
    expect(within(rowFor('corporate bond')).queryByText(/your product/i)).toBeNull();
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
