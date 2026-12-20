import { useEffect, useRef, type ReactNode } from 'react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  /** id of the element labelling the dialog, for aria-labelledby. */
  labelledBy?: string;
  children: ReactNode;
}

/**
 * A modal built on the native `<dialog>` element's `showModal()`. The browser supplies the top layer,
 * the `::backdrop`, focus trapping, an inert background, and Esc to close. A backdrop click does not
 * close it, because there is no native light-dismiss. The only bridge to React is syncing the
 * imperative open and close with the `open` prop.
 */
export function Modal({ open, onClose, labelledBy, children }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  // Lock background scroll while the modal is open.
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  return (
    <dialog ref={dialogRef} aria-labelledby={labelledBy} onClose={onClose} className="dialog">
      {children}
    </dialog>
  );
}
