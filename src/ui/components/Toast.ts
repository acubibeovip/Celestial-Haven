export function createToastQueue(
  announce: (message: string) => void,
  schedule: (next: () => void) => () => void,
) {
  const pending: string[] = [];
  let cancel: (() => void) | undefined;
  let current = '';
  function next() {
    current = pending.shift() ?? '';
    if (!current) {
      cancel = undefined;
      announce('');
      return;
    }
    announce(current);
    cancel = schedule(next);
  }
  return {
    push(message: string) {
      if (!message || (pending.at(-1) ?? current) === message) return;
      pending.push(message);
      if (!cancel) next();
    },
    clear() {
      cancel?.();
      cancel = undefined;
      pending.length = 0;
      current = '';
      announce('');
    },
  };
}

function duration(property: string): number {
  const value = getComputedStyle(document.documentElement).getPropertyValue(property).trim();
  return Number.parseFloat(value) * (value.endsWith('ms') ? 1 : 1000);
}

export function createToast(testId: string) {
  const element = document.createElement('div');
  const visible = document.createElement('p');
  visible.dataset.testid = testId;
  visible.className = 'world-toast';
  const live = document.createElement('p');
  live.className = 'visually-hidden';
  live.setAttribute('aria-live', 'polite');
  live.setAttribute('aria-atomic', 'true');
  element.append(visible, live);

  const holdMs = duration('--toast-hold');
  const announceMs = duration('--toast-announce');

  // Keep the newest feedback visible immediately. Queue announcements so a
  // burst of events does not overwrite messages before assistive tech reads them.
  const queue = createToastQueue((message) => { live.textContent = message; }, (advance) => {
    const timer = window.setTimeout(advance, announceMs);
    return () => window.clearTimeout(timer);
  });
  let hide: number | undefined;
  return {
    element,
    announce(message: string) {
      window.clearTimeout(hide);
      visible.textContent = message;
      queue.push(message);
      hide = window.setTimeout(() => { visible.textContent = ''; }, holdMs);
    },
    destroy() {
      window.clearTimeout(hide);
      queue.clear();
      element.remove();
    },
  };
}
