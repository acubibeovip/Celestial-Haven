import { sessionErrorKeys, type ContentRegistry } from '../application/ContentRegistry';
import type { UpgradeRow } from '../application/upgradeView';
import type { CraftingRow } from '../application/craftingView';
import { formatWorldText } from '../application/worldFeedback';
import { createButton, disableWithReason } from './components/Button';
import { createDialog } from './components/Dialog';
import { createListRow } from './components/ListRow';
import { createTabs } from './components/Tabs';

export function mountCraftingPanel(
  host: HTMLElement, text: ContentRegistry['text'], nameItem: (id: string) => string,
  onCraft: (recipeId: string) => void, onUpgrade: (gearId: string) => void, reducedMotion: boolean,
) {
  const dialog = createDialog({
    host, className: 'crafting-dialog', id: 'crafting-title', title: '',
    closeLabel: text('ui.back'), reducedMotion, arrows: ['ArrowUp', 'ArrowDown'],
  });
  const body = document.createElement('div');
  body.id = 'forge-panel';
  const list = document.createElement('ol');
  body.append(list);
  let recipes: readonly CraftingRow[] = [];
  let gear: readonly UpgradeRow[] | undefined;
  let upgrading = false;
  const tabs = createTabs({ craft: text('ui.crafting.craft'), upgrade: text('ui.upgrade.tab') }, body, (key) => {
    upgrading = key === 'upgrade';
    renderPanel();
  });
  tabs.element.className = 'forge-tabs';
  const feedback = document.createElement('div');
  feedback.className = 'crafting-feedback';
  dialog.element.append(tabs.element, feedback, body);
  host.ownerDocument.body.append(dialog.element);

  function render(rows: readonly CraftingRow[]): void {
    const active = document.activeElement;
    const activeRecipe = active instanceof HTMLButtonElement ? active.dataset.recipeId : undefined;
    let focusedReplacement: HTMLButtonElement | undefined;
    list.replaceChildren(...rows.map((row) => {
      const entry = createListRow(row.outputs.map(({ itemId, quantity }) =>
        formatWorldText(text, 'ui.crafting.output', { item: nameItem(itemId), quantity }),
      ).join(', '));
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
      const button = createButton(text('ui.crafting.craft'), () => onCraft(row.recipeId), 'primary');
      button.dataset.recipeId = row.recipeId;
      entry.append(inputs, xp, button);
      if (row.reason) {
        const reason = text(row.reason === 'INSUFFICIENT_ITEMS' ? 'ui.crafting.missing_items' : sessionErrorKeys[row.reason]);
        entry.append(disableWithReason(button, reason, `craft-reason-${row.recipeId}`));
      }
      if (row.recipeId === activeRecipe && !button.disabled) focusedReplacement = button;
      return entry;
    }));
    if (activeRecipe) (focusedReplacement ?? dialog.close).focus({ preventScroll: true });
  }

  function renderUpgrades(rows: readonly UpgradeRow[]): void {
    const active = document.activeElement;
    const activeGear = active instanceof HTMLButtonElement ? active.dataset.gearId : undefined;
    let replacement: HTMLButtonElement | undefined;
    list.replaceChildren(...rows.map((row) => {
      const entry = createListRow(formatWorldText(text, 'ui.upgrade.gear_level', {
        item: nameItem(row.itemId), level: row.level,
      }));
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
      const button = createButton(text('ui.upgrade.tab'), () => onUpgrade(row.gearId), 'primary');
      button.dataset.gearId = row.gearId;
      entry.append(button);
      if (row.reason) {
        const reason = text(row.reason === 'INSUFFICIENT_ITEMS' ? 'ui.crafting.missing_items' : sessionErrorKeys[row.reason]);
        entry.append(disableWithReason(button, reason, `upgrade-reason-${row.gearId}`));
      }
      if (row.gearId === activeGear && !button.disabled) replacement = button;
      return entry;
    }));
    if (replacement) replacement.focus({ preventScroll: true });
    else if (activeGear) tabs.focus('upgrade');
  }

  function renderPanel(): void {
    tabs.element.hidden = gear === undefined;
    if (gear === undefined) {
      body.removeAttribute('role');
      body.removeAttribute('aria-labelledby');
    } else {
      body.setAttribute('role', 'tabpanel');
      tabs.select(upgrading ? 'upgrade' : 'craft');
    }
    if (upgrading && gear) renderUpgrades(gear);
    else render(recipes);
  }

  return {
    feedback,
    isOpen: dialog.isOpen,
    open(title: string, rows: readonly CraftingRow[], upgrades?: readonly UpgradeRow[]): void {
      if (dialog.isOpen()) return;
      dialog.heading.textContent = title;
      recipes = rows;
      gear = upgrades;
      upgrading = false;
      renderPanel();
      dialog.open();
    },
    onClose: dialog.onClose,
    render(rows: readonly CraftingRow[], upgrades?: readonly UpgradeRow[]): void {
      recipes = rows;
      gear = upgrades;
      renderPanel();
    },
    destroy: dialog.destroy,
  };
}
