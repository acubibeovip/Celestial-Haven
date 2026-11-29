import { bagActionError, bagSnapshot, type BagCommand, type BagSelection } from '../application/bagView';
import { sessionErrorKeys, type ContentRegistry } from '../application/ContentRegistry';
import type { GameSession } from '../application/GameSession';
import { formatWorldText } from '../application/worldFeedback';
import { dismissOnBackdrop } from './dialogBackdrop';

export function mountBagPanel(
  host: HTMLElement, session: GameSession, catalog: Parameters<typeof bagSnapshot>[1],
  text: ContentRegistry['text'], itemName: (id: string) => string, reducedMotion: boolean,
) {
  const dialog = document.createElement('dialog');
  dialog.className = 'crafting-dialog bag-dialog';
  dialog.dataset.reducedMotion = String(reducedMotion);
  const title = document.createElement('h2');
  title.id = 'bag-title';
  title.textContent = text('ui.bag.title');
  dialog.setAttribute('aria-labelledby', title.id);
  const header = document.createElement('header');
  const close = button(text('ui.back'), () => dialog.close());
  header.append(title, close);
  const content = document.createElement('div');
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  dialog.append(header, status, content);
  document.body.append(dialog);

  let selection: BagSelection | undefined;
  let moveFrom: number | undefined;
  let restoreFocus: HTMLElement | undefined;

  function button(label: string, action: () => void): HTMLButtonElement {
    const control = document.createElement('button');
    control.type = 'button';
    control.className = 'button';
    control.textContent = label;
    control.addEventListener('click', action);
    return control;
  }

  function dispatch(command: BagCommand): void {
    const result = session.dispatch(command);
    status.textContent = result.ok ? '' : text(sessionErrorKeys[result.error]);
    render();
  }

  function render(): void {
    const view = bagSnapshot(session.snapshot(), catalog);
    if (!view) return;
    const { player } = view;
    const active = document.activeElement;
    const focusKey = active instanceof HTMLElement ? active.dataset.bagFocus : undefined;
    const empty = text('ui.bag.empty');
    const fmt = (key: string, values: Record<string, string | number>) => formatWorldText(text, key, values);
    const gearName = (gear: { defId: string; upgrade: number } | null | undefined) => gear
      ? fmt('ui.upgrade.gear_level', { item: itemName(gear.defId), level: gear.upgrade }) : empty;
    const heading = (key: string) => {
      const element = document.createElement('h3');
      element.textContent = text(key);
      return element;
    };
    const row = (message: string) => {
      const element = document.createElement('p');
      element.textContent = message;
      return element;
    };
    const grid = document.createElement('div');
    grid.className = 'bag-grid';
    const equipment = document.createElement('div');
    equipment.className = 'bag-controls';
    const hotbar = document.createElement('div');
    hotbar.className = 'bag-controls';
    const actions = document.createElement('div');
    actions.className = 'bag-controls bag-actions';
    const stats = document.createElement('div');
    stats.className = 'bag-stats';
    stats.append(row(fmt('ui.bag.coins', { coins: player.coins })));
    if (view.stats) {
      for (const [stat, value] of Object.entries(view.stats)) {
        stats.append(row(fmt('ui.bag.stat', { stat: text(`ui.upgrade.stat_${stat.toLowerCase()}`), value })));
      }
    }

    function select(target: BagSelection, key: string, label: string): HTMLButtonElement {
      const control = button(label, () => {
        if (target.type === 'bag' && moveFrom !== undefined) {
          const from = moveFrom;
          moveFrom = undefined;
          selection = target;
          dispatch({ type: 'MoveBagSlot', from, to: target.index });
        } else {
          selection = target;
          moveFrom = undefined;
          status.textContent = '';
          render();
        }
      });
      control.dataset.bagFocus = key;
      control.setAttribute('aria-pressed', String(
        target.type === selection?.type &&
        ('index' in target ? 'index' in selection && selection.index === target.index
          : 'slot' in selection && selection.slot === target.slot),
      ));
      return control;
    }

    view.bag.forEach((slot, index) => {
      const name = slot && 'kind' in slot ? fmt('ui.crafting.output', { item: itemName(slot.itemId), quantity: slot.quantity })
        : gearName(slot);
      const control = select({ type: 'bag', index }, `slot-${index}`, fmt('ui.bag.slot', { slot: index + 1, name }));
      if (moveFrom !== undefined) {
        const reason = bagActionError(player, { type: 'MoveBagSlot', from: moveFrom, to: index }, catalog);
        if (reason) {
          control.disabled = true;
          const message = document.createElement('span');
          message.textContent = text(sessionErrorKeys[reason]);
          control.append(message);
        }
      }
      grid.append(control);
    });
    for (const { slot, gear } of view.equipped) {
      equipment.append(select({ type: 'equipment', slot }, slot,
        fmt('ui.bag.equipped', { slot: text(`ui.bag.${slot.toLowerCase()}`), name: gearName(gear) })));
    }
    view.hotbar.forEach((stack, index) => {
      hotbar.append(select({ type: 'hotbar', index }, `hotbar-${index}`,
        fmt('ui.bag.hotbar_slot', {
          slot: index + 1,
          name: stack ? fmt('ui.crafting.output', { item: itemName(stack.itemId), quantity: stack.quantity }) : empty,
        })));
    });

    function action(label: string, command: BagCommand): void {
      const group = document.createElement('div');
      const control = button(label, () => dispatch(command));
      control.dataset.bagFocus = label;
      const reason = bagActionError(player, command, catalog);
      control.disabled = reason !== undefined;
      group.append(control);
      if (reason) {
        const message = row(text(command.type === 'AssignHotbar' && reason === 'WRONG_ITEM_KIND'
          ? 'ui.bag.hotbar_kind' : sessionErrorKeys[reason]));
        message.id = `bag-reason-${actions.childElementCount}`;
        control.setAttribute('aria-describedby', message.id);
        group.append(message);
      }
      actions.append(group);
    }

    if (moveFrom !== undefined) {
      actions.append(row(text('ui.bag.choose_destination')), button(text('ui.bag.cancel_move'), () => {
        moveFrom = undefined;
        render();
      }));
    } else if (selection?.type === 'bag') {
      const index = selection.index;
      const slot = player.bag[index];
      if (slot) {
        const move = button(text('ui.bag.move'), () => {
          moveFrom = index;
          render();
          content.querySelector<HTMLButtonElement>('.bag-grid button:not(:disabled)')?.focus();
        });
        move.dataset.bagFocus = 'move';
        actions.append(move);
        if (slot.kind === 'gear') action(text('ui.bag.equip'), { type: 'Equip', gearId: slot.gearId });
        else player.hotbar.forEach((_, hotbarIndex) => action(
          fmt('ui.bag.assign', { slot: hotbarIndex + 1 }), { type: 'AssignHotbar', index: hotbarIndex, itemId: slot.itemId },
        ));
      }
    } else if (selection?.type === 'equipment') {
      action(text('ui.bag.unequip'), { type: 'Unequip', slot: selection.slot });
    } else if (selection?.type === 'hotbar') {
      action(text('ui.bag.clear'), { type: 'AssignHotbar', index: selection.index, itemId: null });
    }

    content.replaceChildren(stats, heading('ui.bag.equipment'), equipment, heading('ui.bag.hotbar'), hotbar,
      actions, heading('ui.bag.grid'), grid);
    if (focusKey) {
      const replacement = [...content.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')]
        .find((candidate) => candidate.dataset.bagFocus === focusKey);
      (replacement ?? close).focus({ preventScroll: true });
    }
  }

  dialog.addEventListener('keydown', (event) => {
    if (!['Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const buttons = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
    const index = buttons.findIndex((control) => control === document.activeElement);
    const previous = event.key === 'ArrowUp' || event.key === 'ArrowLeft' || (event.key === 'Tab' && event.shiftKey);
    const next = index < 0 ? (previous ? buttons.length - 1 : 0)
      : (index + buttons.length + (previous ? -1 : 1)) % buttons.length;
    buttons[next]?.focus();
  });
  dismissOnBackdrop(dialog, () => dialog.close());
  dialog.addEventListener('close', () => {
    if (restoreFocus?.isConnected) restoreFocus.focus();
    else host.focus();
    restoreFocus = undefined;
  });

  return {
    isOpen: () => dialog.open,
    open(): void {
      if (dialog.open) return;
      restoreFocus = document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
      selection = undefined;
      moveFrom = undefined;
      status.textContent = '';
      render();
      dialog.showModal();
      dialog.scrollTop = 0;
      close.focus();
    },
    destroy: () => dialog.remove(),
  };
}
