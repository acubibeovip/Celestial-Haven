import { sessionErrorKeys, type ContentRegistry } from '../application/ContentRegistry';
import type { UpgradeRow } from '../application/upgradeView';
import type { CraftingRow } from '../application/craftingView';
import { formatWorldText } from '../application/worldFeedback';
import { dismissOnBackdrop } from './dialogBackdrop';

export function mountCraftingPanel(
  host: HTMLElement, text: ContentRegistry['text'], nameItem: (id: string) => string,
  onCraft: (recipeId: string) => void, onUpgrade: (gearId: string) => void, reducedMotion: boolean,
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
  const body = document.createElement('div');
  body.id = 'forge-panel';
  const list = document.createElement('ol');
  body.append(list);
  const tabs = document.createElement('div');
  tabs.className = 'forge-tabs';
  tabs.setAttribute('role', 'tablist');
  const craftTab = document.createElement('button');
  const upgradeTab = document.createElement('button');
  for (const [button, key] of [[craftTab, 'ui.crafting.craft'], [upgradeTab, 'ui.upgrade.tab']] as const) {
    button.type = 'button';
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-controls', 'forge-panel');
    button.className = 'button';
    button.textContent = text(key);
    tabs.append(button);
  }
  let recipes: readonly CraftingRow[] = [];
  let gear: readonly UpgradeRow[] | undefined;
  let upgrading = false;
  const feedback = document.createElement('div');
  feedback.className = 'crafting-feedback';
  dialog.append(header, tabs, feedback, body);
  host.ownerDocument.body.append(dialog);

  let restoreFocus: HTMLElement | undefined;
  dialog.addEventListener('close', () => {
    if (restoreFocus?.isConnected && restoreFocus.getClientRects().length) restoreFocus.focus();
    else host.focus();
    restoreFocus = undefined;
  });
  dismissOnBackdrop(dialog, () => dialog.close());
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('keydown', (event) => {
    if (!['Tab', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const buttons = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
      .filter((button) => button.tabIndex >= 0 && !button.closest('[hidden]'));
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

  function renderUpgrades(rows: readonly UpgradeRow[]): void {
    const active = document.activeElement;
    const activeGear = active instanceof HTMLButtonElement ? active.dataset.gearId : undefined;
    let replacement: HTMLButtonElement | undefined;
    list.replaceChildren(...rows.map((row) => {
      const entry = document.createElement('li');
      const title = document.createElement('h3');
      title.textContent = formatWorldText(text, 'ui.upgrade.gear_level', { item: nameItem(row.itemId), level: row.level });
      entry.append(title);
      if (row.coins) {
        const costs = document.createElement('ul');
        for (const cost of [...row.costs.map(({ itemId, have, need }) => ({ item: nameItem(itemId), have, need })),
          { item: text('ui.upgrade.coins'), ...row.coins }]) {
          const line = document.createElement('li');
          const short = cost.have < cost.need;
          line.classList.toggle('crafting-insufficient', short);
          line.textContent = formatWorldText(text, short ? 'ui.crafting.input_short' : 'ui.crafting.input', cost);
          costs.append(line);
        }
        entry.append(costs);
      }
      for (const { stat, before, after } of row.stats) {
        const line = document.createElement('p');
        line.textContent = formatWorldText(text, 'ui.upgrade.stat_preview', { stat: text(`ui.upgrade.stat_${stat.toLowerCase()}`), before, after });
        entry.append(line);
      }
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'button button-primary';
      button.dataset.gearId = row.gearId;
      button.textContent = text('ui.upgrade.tab');
      button.disabled = row.reason !== undefined;
      button.addEventListener('click', () => onUpgrade(row.gearId));
      entry.append(button);
      if (row.reason) {
        const reason = document.createElement('p');
        reason.id = `upgrade-reason-${row.gearId}`;
        reason.textContent = text(row.reason === 'INSUFFICIENT_ITEMS' ? 'ui.crafting.missing_items' : sessionErrorKeys[row.reason]);
        button.setAttribute('aria-describedby', reason.id);
        entry.append(reason);
      }
      if (row.gearId === activeGear && !button.disabled) replacement = button;
      return entry;
    }));
    if (activeGear) (replacement ?? upgradeTab).focus({ preventScroll: true });
  }

  function renderPanel(): void {
    tabs.hidden = gear === undefined;
    if (gear === undefined) body.removeAttribute('role');
    else body.setAttribute('role', 'tabpanel');
    for (const [tab, selected] of [[craftTab, !upgrading], [upgradeTab, upgrading]] as const) {
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    }
    if (upgrading && gear) renderUpgrades(gear);
    else render(recipes);
  }
  tabs.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    (upgrading ? craftTab : upgradeTab).click();
    (upgrading ? upgradeTab : craftTab).focus();
  });
  craftTab.addEventListener('click', () => { upgrading = false; renderPanel(); });
  upgradeTab.addEventListener('click', () => { upgrading = true; renderPanel(); });

  return {
    feedback,
    isOpen: () => dialog.open,
    open(title: string, rows: readonly CraftingRow[], upgrades?: readonly UpgradeRow[]): void {
      if (dialog.open) return;
      restoreFocus = document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
      heading.textContent = title;
      recipes = rows;
      gear = upgrades;
      upgrading = false;
      renderPanel();
      dialog.showModal();
      dialog.scrollTop = 0;
      close.focus();
    },
    onClose: (callback: () => void) => dialog.addEventListener('close', callback),
    render(rows: readonly CraftingRow[], upgrades?: readonly UpgradeRow[]): void {
      recipes = rows;
      gear = upgrades;
      renderPanel();
    },
    destroy: () => dialog.remove(),
  };
}
