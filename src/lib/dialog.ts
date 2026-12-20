/**
 * Radix dialogs dismiss on Escape from a capture-phase document listener, so
 * an inline field inside a dialog can't stop the dialog closing by calling
 * `stopPropagation()` in its own `onKeyDown`. Mark such fields with
 * `{...localEscapeProps}` and pass {@link keepDialogOpenForLocalEscape} as the
 * dialog's `onEscapeKeyDown`; the field's handler then gets Escape to itself.
 */
export const LOCAL_ESCAPE_ATTRIBUTE = 'data-local-escape';

export const localEscapeProps = { [LOCAL_ESCAPE_ATTRIBUTE]: '' } as const;

interface EscapeEventLike {
  target: EventTarget | null;
  preventDefault: () => void;
}

export function keepDialogOpenForLocalEscape(event: EscapeEventLike): void {
  const target = event.target as { closest?: (selector: string) => unknown } | null;
  if (target && typeof target.closest === 'function' && target.closest(`[${LOCAL_ESCAPE_ATTRIBUTE}]`)) {
    event.preventDefault();
  }
}
