import { dismissOnBackdrop } from '../dialogBackdrop';
import { createButton } from './Button';

type DialogOptions = {
  host: HTMLElement;
  className: string;
  id: string;
  title: string;
  closeLabel: string;
  reducedMotion?: boolean;
  layout?: 'inline';
  arrows?: readonly string[];
};

export function createDialog({ host, className, id, title, closeLabel, reducedMotion, layout, arrows = [] }: DialogOptions) {
  const element = host.ownerDocument.createElement('dialog');
  element.className = `ui-dialog ${className}`;
  if (reducedMotion !== undefined) element.dataset.reducedMotion = String(reducedMotion);
  const heading = host.ownerDocument.createElement('h2');
  heading.id = id;
  heading.textContent = title;
  element.setAttribute('aria-labelledby', id);
  const close = createButton(closeLabel, dismiss);
  let restoreFocus: HTMLElement | undefined;
  let onDismiss: (() => void) | undefined;

  function dismiss() {
    if (!element.open) return;
    element.close();
    onDismiss?.();
    onDismiss = undefined;
    if (restoreFocus?.isConnected && restoreFocus.getClientRects().length) restoreFocus.focus();
    else host.focus();
    restoreFocus = undefined;
  }

  if (layout === 'inline') element.append(heading, close);
  else {
    const header = host.ownerDocument.createElement('header');
    header.append(heading, close);
    element.append(header);
  }

  dismissOnBackdrop(element, dismiss);
  element.addEventListener('cancel', (event) => {
    event.preventDefault();
    dismiss();
  });
  element.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || (event.key !== 'Tab' && !arrows.includes(event.key))) return;
    event.preventDefault();
    const focusable = [...element.querySelectorAll<HTMLElement>(
      'button, input, select, textarea, a[href], [tabindex]',
    )].filter((item) => item.tabIndex >= 0 && !item.matches(':disabled') && item.getClientRects().length);
    const current = focusable.findIndex((item) => item === host.ownerDocument.activeElement);
    const backward = event.key === 'ArrowUp' || event.key === 'ArrowLeft' || (event.key === 'Tab' && event.shiftKey);
    const next = current < 0 ? (backward ? focusable.length - 1 : 0)
      : (current + (backward ? -1 : 1) + focusable.length) % focusable.length;
    focusable[next]?.focus();
  });

  return {
    element, heading, close, dismiss,
    isOpen: () => element.open,
    onClose(callback: () => void) { element.addEventListener('close', callback); },
    open(onClose?: () => void) {
      if (element.open) return;
      const active = host.ownerDocument.activeElement;
      restoreFocus = active instanceof HTMLElement ? active : undefined;
      onDismiss = onClose;
      element.showModal();
      element.scrollTop = 0;
      close.focus();
    },
    destroy() {
      dismiss();
      element.remove();
    },
  };
}
