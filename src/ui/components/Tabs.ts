import { createButton } from './Button';

export function tabIndexForKey(index: number, count: number, key: string): number | undefined {
  switch (key) {
    case 'ArrowLeft': return (index + count - 1) % count;
    case 'ArrowRight': return (index + 1) % count;
    case 'Home': return 0;
    case 'End': return count - 1;
    default: return undefined;
  }
}

export function createTabs<Key extends string>(
  labels: Readonly<Record<Key, string>>, panel: HTMLElement, onSelect: (key: Key) => void,
) {
  const element = document.createElement('div');
  element.setAttribute('role', 'tablist');
  const keys = Object.keys(labels) as Key[];
  const buttons = keys.map((key) => {
    const button = createButton(labels[key], () => { select(key); onSelect(key); });
    button.id = `${panel.id}-tab-${key}`;
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-controls', panel.id);
    element.append(button);
    return button;
  });

  function select(key: Key) {
    const selected = keys.indexOf(key);
    buttons.forEach((button, index) => {
      button.setAttribute('aria-selected', String(index === selected));
      button.tabIndex = index === selected ? 0 : -1;
    });
    panel.setAttribute('aria-labelledby', buttons[selected]!.id);
  }

  element.addEventListener('keydown', (event) => {
    const index = buttons.findIndex((button) => button === event.target);
    if (index < 0) return;
    const target = tabIndexForKey(index, buttons.length, event.key);
    if (target === undefined) return;
    event.preventDefault();
    const button = buttons[target]!;
    button.click();
    button.focus();
  });

  return { element, select, focus: (key: Key) => buttons[keys.indexOf(key)]?.focus({ preventScroll: true }) };
}
