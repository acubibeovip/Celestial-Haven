import type { ContentRegistry } from '../application/ContentRegistry';
import { createButton } from './components/Button';
import { createDialog } from './components/Dialog';
import { createHudChip } from './components/HudChip';
import { createToast } from './components/Toast';

export function mountWorldPanel(host: HTMLElement, text: ContentRegistry['text'], interact: () => void) {
  const layout = document.createElement('div');
  layout.className = 'world-panel';
  const hud = document.createElement('div');
  hud.className = 'world-hud';

  const mapName = createHudChip('map-name', true);
  const day = createHudChip('world-day');
  const xp = createHudChip('world-xp');
  const prompt = createHudChip('interaction-prompt');
  prompt.classList.add('world-prompt');
  prompt.hidden = true;

  const bagButton = createButton(text('ui.bag.open'));
  bagButton.classList.add('world-bag');
  hud.append(mapName, day, xp, bagButton);
  const action = createButton(text('ui.world.interact'), interact);
  action.classList.add('world-interact');
  action.hidden = true;
  const toast = createToast('world-toast');

  const sleepDialog = createDialog({
    host, className: 'world-sleep', id: 'sleep-dialog-label', layout: 'inline',
    title: text('ui.world.sleep_question'), closeLabel: text('ui.world.no'),
  });
  let sleep: (() => void) | undefined;
  const yes = createButton(text('ui.world.yes'), () => {
    const confirm = sleep;
    sleepDialog.dismiss();
    confirm?.();
  });
  sleepDialog.close.before(yes);
  layout.append(hud, prompt, action, toast.element, sleepDialog.element);
  host.append(layout);

  return {
    toast: toast.element,
    resetToast: () => layout.append(toast.element),
    bagButton,
    mapName,
    day,
    xp,
    isDialogOpen: sleepDialog.isOpen,
    showPrompt(message: string | undefined, x = 0, y = 0): void {
      if (prompt.textContent !== (message ?? '')) prompt.textContent = message ?? '';
      prompt.hidden = message === undefined;
      action.hidden = prompt.hidden;
      if (message === undefined) {
        if (document.activeElement === action) host.focus();
        return;
      }
      const halfWidth = prompt.offsetWidth / 2;
      prompt.style.left = `${Math.max(halfWidth + 4, Math.min(host.clientWidth - halfWidth - 4, x))}px`;
      prompt.style.top = `${Math.max(prompt.offsetHeight + 4, y)}px`;
    },
    announce: toast.announce,
    confirmSleep(onConfirm: () => void): void {
      if (sleepDialog.isOpen()) return;
      sleep = onConfirm;
      sleepDialog.open(() => { sleep = undefined; });
    },
    destroy(): void {
      toast.destroy();
      sleepDialog.destroy();
      layout.remove();
    },
  };
}
