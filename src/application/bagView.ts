import { equip, unequip } from '@domain/equipment/equipment';
import { countItem } from '@domain/inventory/checkBagInvariants';
import { assignHotbar, moveSlot } from '@domain/inventory/layout';
import type { NewGameCatalog, PlayerState } from '@domain/player/types';
import { projectStats } from '@domain/progression/projectStats';
import type { SessionCommand, SessionError, SessionState } from './GameSession';

export const equipmentSlots = ['mainHand', 'body', 'accessory'] as const;
export type BagSelection = { type: 'bag' | 'hotbar'; index: number } |
  { type: 'equipment'; slot: typeof equipmentSlots[number] };
export type BagCommand = Extract<SessionCommand, { type: 'Equip' | 'Unequip' | 'MoveBagSlot' | 'AssignHotbar' }>;

export function bagSnapshot(snapshot: Readonly<SessionState>, catalog: NewGameCatalog) {
  if (snapshot.phase !== 'playing') return undefined;
  const { player } = snapshot;
  const gear = new Map(player.gear.map((instance) => [instance.id, instance]));
  const stats = projectStats(player, catalog);
  return {
    player, stats: stats.ok ? stats.value : undefined,
    bag: player.bag.map((slot) => slot?.kind === 'gear' ? gear.get(slot.gearId) : slot),
    hotbar: player.hotbar.map((itemId) => itemId === null ? null : { itemId, quantity: countItem(player, itemId) }),
    equipped: equipmentSlots.map((slot) => ({ slot, gear: gear.get(player.equipped[slot] ?? '') })),
  };
}

export function bagActionError(
  state: Readonly<PlayerState>, command: BagCommand, catalog: NewGameCatalog,
): SessionError | undefined {
  switch (command.type) {
    case 'Equip': {
      const result = equip(state, command.gearId, catalog);
      return result.ok ? undefined : result.error;
    }
    case 'Unequip': {
      const result = unequip(state, command.slot);
      return result.ok ? undefined : result.error;
    }
    case 'MoveBagSlot': {
      const result = moveSlot(state, command.from, command.to, catalog);
      return result.ok ? undefined : result.error;
    }
    case 'AssignHotbar': {
      const result = assignHotbar(state, command.index, command.itemId, catalog);
      return result.ok ? undefined : result.error;
    }
  }
}
