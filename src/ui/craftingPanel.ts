import { sessionErrorKeys, type ContentRegistry } from '../application/ContentRegistry';
import type { CraftingRow } from '../application/craftingView';
import { formatWorldText } from '../application/worldFeedback';

export function mountCraftingPanel(
  host: HTMLElement, text: ContentRegistry['text'], nameItem: (id: string) => string,
  onCraft: (recipeId: string) => void, reducedMotion: boolean,
) {
  const dialog = document.createElement('dialog');
  dialog.className = 'crafting-dialog';
  dialog.dataset.reducedMotion = String(reducedMotion);
  const heading = document.createElement('h2');
  heading.id = 'crafting-title';
  dialog.setAttribute('aria-labelledby', heading.id);
  const close = document.createElement('button');
  close.className = 'button';
  close.type = 'button';
  close.textContent = text('ui.back');
  const header = document.createElement('header');
  header.append(heading, close);
  const list = document.createElement('ol');
  const feedback = document.createElement('div');
  feedback.className = 'crafting-feedback';
  dialog.append(header, feedback, list);
  host.ownerDocument.body.append(dialog);

  let restoreFocus: HTMLElement | undefined;
  dialog.addEventListener('close', () => {
    if (restoreFocus?.isConnected && restoreFocus.getClientRects().length) restoreFocus.focus();
    else host.focus();
    restoreFocus = undefined;
  });
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('keydown', (event) => {
    if (!['Tab', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const buttons = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
    const current = buttons.findIndex((button) => button === document.activeElement);
    const backward = event.key === 'ArrowUp' || (event.key === 'Tab' && event.shiftKey);
    buttons[(current + (backward ? -1 : 1) + buttons.length) % buttons.length]?.focus();
  });

  function render(rows: readonly CraftingRow[]): void {
    const active = document.activeElement;
    const activeRecipe = active instanceof HTMLButtonElement ? active.dataset.recipeId : undefined;
    let focusedReplacement: HTMLButtonElement | undefined;
    list.replaceChildren(...rows.map((row) => {
      const entry = document.createElement('li');
      const title = document.createElement('h3');
      title.textContent = row.outputs.map(({ itemId, quantity }) =>
        formatWorldText(text, 'ui.crafting.output', { item: nameItem(itemId), quantity }),
      ).join(', ');
      const inputs = document.createElement('ul');
      for (const { itemId, have, need } of row.inputs) {
        const input = document.createElement('li');
        const insufficient = have < need;
        input.classList.toggle('crafting-insufficient', insufficient);
        input.textContent = formatWorldText(text, insufficient ? 'ui.crafting.input_short' : 'ui.crafting.input', {
          item: nameItem(itemId), have, need,
        });
        inputs.append(input);
      }

      const xp = document.createElement('p');
      xp.textContent = formatWorldText(text, row.firstTime ? 'ui.crafting.xp_first' : 'ui.crafting.xp', { xp: row.xp });
      const button = document.createElement('button');
      button.className = 'button button-primary';
      button.type = 'button';
      button.textContent = text('ui.crafting.craft');
      button.dataset.recipeId = row.recipeId;
      button.disabled = row.reason !== undefined;
      button.addEventListener('click', () => onCraft(row.recipeId));
      entry.append(title, inputs, xp, button);
      if (row.reason) {
        const reason = document.createElement('p');
        reason.textContent = text(row.reason === 'INSUFFICIENT_ITEMS' ? 'ui.crafting.missing_items' : sessionErrorKeys[row.reason]);
        reason.id = `craft-reason-${row.recipeId}`;
        button.setAttribute('aria-describedby', reason.id);
        entry.append(reason);
      }
      if (row.recipeId === activeRecipe && !button.disabled) focusedReplacement = button;
      return entry;
    }));
    if (activeRecipe) (focusedReplacement ?? close).focus({ preventScroll: true });
  }

  return {
    feedback,
    isOpen: () => dialog.open,
    open(title: string, rows: readonly CraftingRow[]): void {
      if (dialog.open) return;
      restoreFocus = document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
      heading.textContent = title;
      render(rows);
      dialog.showModal();
      dialog.scrollTop = 0;
      close.focus();
    },
    onClose: (callback: () => void) => dialog.addEventListener('close', callback),
    render,
    destroy: () => dialog.remove(),
  };
}
