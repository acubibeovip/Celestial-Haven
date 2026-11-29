import { countItem } from '@domain/inventory/checkBagInvariants';
import { getEntry } from '@domain/player/catalog';
import type { NewGameCatalog, Stats } from '@domain/player/types';
import { projectStats } from '@domain/progression/projectStats';
import { gearStat, upgradeGear, type UpgradeError } from '@domain/upgrade/upgradeGear';
import type { SessionState } from './GameSession';

const statKeys = ['maxHp', 'maxMana', 'power', 'guard'] as const;

export interface UpgradeRow {
  gearId: string;
  itemId: string;
  level: number;
  costs: { itemId: string; have: number; need: number }[];
  coins: { have: number; need: number } | undefined;
  stats: { stat: keyof Stats; before: number; after: number }[];
  reason: UpgradeError | undefined;
}

export function upgradeRows(snapshot: Readonly<SessionState>, catalog: NewGameCatalog): UpgradeRow[] {
  if (snapshot.phase !== 'playing') return [];
  const state = snapshot.player;
  const equipped = ([state.equipped.mainHand, state.equipped.body, state.equipped.accessory]).filter((id) => id !== undefined);
  const ids = [...equipped, ...state.bag.flatMap((slot) => slot?.kind === 'gear' ? [slot.gearId] : [])];
  const before = projectStats(state, catalog);
  return ids.flatMap((gearId) => {
    const instance = state.gear.find(({ id }) => id === gearId);
    if (!instance) return [];
    const gear = getEntry(catalog.items, instance.defId)?.gear;
    if (!gear) return [];
    const attempt = upgradeGear(state, gearId, catalog);
    const cost = catalog.upgrades.costs[gear.upgradeTier][instance.upgrade];
    const isEquipped = equipped.includes(gearId);
    const forecast = attempt.ok ? attempt.value.state : {
      ...state, gear: state.gear.map((item) => item.id === gearId ? { ...item, upgrade: item.upgrade + 1 } : item),
    };
    const after = isEquipped && cost ? projectStats(forecast, catalog) : undefined;
    const stats = cost ? statKeys.flatMap((stat) => {
      const base = gear.stats[stat];
      if (base === undefined) return [];
      const percent = catalog.upgrades.bonusPercent;
      return [{
        stat,
        before: isEquipped && before.ok ? before.value[stat] : gearStat(base, instance.upgrade, percent),
        after: after?.ok ? after.value[stat] : gearStat(base, instance.upgrade + 1, percent),
      }];
    }) : [];
    return [{
      gearId, itemId: instance.defId, level: instance.upgrade,
      costs: cost?.inputs.map(({ itemId, quantity }) => ({ itemId, have: countItem(state, itemId), need: quantity })) ?? [],
      coins: cost && { have: state.coins, need: cost.coins },
      stats, reason: attempt.ok ? undefined : attempt.error,
    }];
  });
}
