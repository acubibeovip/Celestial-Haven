export function shouldDismissBackdrop<T>(downTarget: T | null, upTarget: T | null, backdrop: T): boolean {
  return downTarget === backdrop && upTarget === backdrop;
}

export function dismissOnBackdrop(dialog: HTMLDialogElement, close: () => void): void {
  let backdropPointer: number | undefined;
  let upTarget: HTMLDialogElement | null = null;

  // Native dialogs retarget backdrop events to the dialog, which is also the
  // target when hitting its padding. A captured touch can likewise end inside.
  function backdropTarget(event: MouseEvent): HTMLDialogElement | null {
    if (event.target !== dialog) return null;
    const box = dialog.getBoundingClientRect();
    return event.clientX < box.left || event.clientX >= box.right
      || event.clientY < box.top || event.clientY >= box.bottom ? dialog : null;
  }

  function reset(): void {
    backdropPointer = undefined;
    upTarget = null;
  }

  dialog.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    reset();
    if (dialog.open && backdropTarget(event)) {
      backdropPointer = event.pointerId;
      event.stopPropagation();
    }
  });
  dialog.addEventListener('pointerup', (event) => {
    if (event.pointerId !== backdropPointer) return;
    upTarget = backdropTarget(event);
    if (upTarget) event.stopPropagation();
  });
  dialog.addEventListener('pointercancel', (event) => {
    if (event.pointerId === backdropPointer) reset();
  });
  dialog.addEventListener('close', reset);

  function isBackdropGesture(): boolean {
    const downTarget = backdropPointer === undefined ? null : dialog;
    return dialog.open && shouldDismissBackdrop(downTarget, upTarget, dialog);
  }

  // Close on the activation click, or consume the touchend before the browser
  // can send a compatibility click through to the world.
  dialog.addEventListener('touchend', (event) => {
    if (event.target !== dialog || event.touches.length !== 0 || !event.cancelable || !isBackdropGesture()) return;
    event.preventDefault();
    event.stopPropagation();
    reset();
    close();
  }, { passive: false });

  dialog.addEventListener('click', (event) => {
    if (event.detail === 0) return;
    const matchingPointer = !('pointerId' in event) || event.pointerId === backdropPointer;
    const dismiss = matchingPointer && isBackdropGesture() && backdropTarget(event) === dialog;
    reset();
    if (!dismiss) return;
    event.preventDefault();
    event.stopPropagation();
    close();
  });
}
