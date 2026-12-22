import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react';
import '../screens/Home/chips.css';
import './sheet.css';

/** Dopo la chiusura i tocchi sulla pagina non valgono: è il resto di un doppio tocco. */
const GUARD_MS = 500;

export interface SheetProps {
  dialog: RefObject<HTMLDialogElement | null>;
  open: boolean;
  /** Chiamata dentro il tocco che chiude: l'evento `close` arriva dopo. */
  onClosing: () => void;
  /** Chiamata a pannello chiuso, in qualunque modo. */
  onClosed: () => void;
}

/**
 * Stato di un pannello. `open` è la sua voce di cronologia, gestita da fuori: così Indietro lo
 * chiude. Alla chiusura il fuoco va su `returnFocus()`.
 */
export function useSheet(
  open: boolean,
  onOpen: () => void,
  onClose: () => void,
  returnFocus: () => HTMLElement,
) {
  const dialog = useRef<HTMLDialogElement>(null);
  /** Ultima chiusura, sull'orologio di `performance.now()`. */
  const closedAt = useRef(-Infinity);
  const onClosing = () => {
    closedAt.current = performance.now();
  };
  return {
    show: () => {
      // Subito: la rotta può restare uguale, e l'effetto non ripartire.
      dialog.current!.showModal();
      onOpen();
    },
    justClosed: () => performance.now() - closedAt.current < GUARD_MS,
    props: {
      dialog,
      open,
      onClosing,
      onClosed: () => {
        onClosing();
        // Ancora aperto per la cronologia: chiuso da Esc, sfondo o scelta.
        if (open) onClose();
        returnFocus().focus();
      },
    } satisfies SheetProps,
  };
}

/** Pannello modale dal basso. Un tocco su un elemento con `data-close` lo chiude. */
export function Sheet({
  dialog,
  open,
  onClosing,
  onClosed,
  title,
  closable = false,
  children,
}: SheetProps & {
  title: string;
  /** Mostra anche il pulsante "Chiudi". */
  closable?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  useEffect(() => {
    const node = dialog.current!;
    if (open && !node.open) node.showModal();
    if (!open && node.open) node.close();
  }, [open, dialog]);
  const close = () => {
    onClosing();
    dialog.current!.close();
  };
  return (
    // Esc e Indietro di Android chiudono un <dialog> modale da soli: basta `onClose`.
    <dialog
      ref={dialog}
      className="sheet l-empty"
      aria-labelledby={id}
      // Se nel frattempo è riaperto, l'evento è di una chiusura superata.
      onClose={() => dialog.current!.open || onClosed()}
      // Un tocco sullo sfondo scuro arriva al <dialog>, uno sul pannello ai suoi figli.
      onClick={({ target, currentTarget }) =>
        (target === currentTarget || (target as Element).closest('[data-close]')) && close()
      }
    >
      <div className="sheet-body">
        <div className="sheet-head">
          <h2 id={id}>{title}</h2>
          {closable && (
            <button type="button" className="sheet-close" aria-label="Chiudi" data-close>
              ×
            </button>
          )}
        </div>
        {children}
      </div>
    </dialog>
  );
}
