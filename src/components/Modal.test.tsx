import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Modal } from './Modal';

// The scroll-lock test mutates document.body; reset it so nothing leaks between tests.
afterEach(() => {
  document.body.style.overflow = '';
});

describe('Modal lifecycle', () => {
  it('opens the dialog and renders children when open flips true', () => {
    const { rerender } = render(
      <Modal open={false} onClose={() => {}}>
        <p>Body content</p>
      </Modal>,
    );
    const dialog = document.querySelector('dialog') as HTMLDialogElement;
    expect(dialog.open).toBe(false);

    rerender(
      <Modal open onClose={() => {}}>
        <p>Body content</p>
      </Modal>,
    );
    expect(dialog.open).toBe(true);
    expect(screen.getByText('Body content')).toBeInTheDocument();
  });

  it('calls onClose when the dialog emits its native close event', () => {
    const onClose = vi.fn();
    render(
      <Modal open onClose={onClose}>
        <p>x</p>
      </Modal>,
    );
    const dialog = document.querySelector('dialog') as HTMLDialogElement;
    dialog.dispatchEvent(new Event('close'));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('locks body scroll while open and restores it on close', () => {
    document.body.style.overflow = 'scroll';
    const { rerender } = render(
      <Modal open onClose={() => {}}>
        <p>x</p>
      </Modal>,
    );
    expect(document.body.style.overflow).toBe('hidden');
    rerender(
      <Modal open={false} onClose={() => {}}>
        <p>x</p>
      </Modal>,
    );
    expect(document.body.style.overflow).toBe('scroll');
  });
});
