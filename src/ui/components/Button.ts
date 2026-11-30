type Variant = 'primary' | 'secondary' | 'quiet';

export function createButton(label: string, onClick?: () => void, variant: Variant = 'secondary'): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = variant === 'secondary' ? 'button' : `button button-${variant}`;
  button.textContent = label;
  if (onClick) button.addEventListener('click', onClick);
  return button;
}

export function disableWithReason(button: HTMLButtonElement, text: string, id: string, tag: 'p' | 'span' = 'p') {
  const reason = document.createElement(tag);
  reason.id = id;
  reason.textContent = text;
  button.disabled = true;
  button.setAttribute('aria-describedby', id);
  return reason;
}
