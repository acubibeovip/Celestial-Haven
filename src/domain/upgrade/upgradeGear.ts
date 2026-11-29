import { applyBagChange } from '@domain/inventory/applyBagChange';
import type { BagError, ItemStack } from '@domain/inventory/types';
import { getEntry } from '@domain/player/catalog';
import type { GearItemInfo, NewGameCatalog, PlayerState } from '@domain/player/types';
import { gainXp, type XpError } from '@domain/progression/gainXp';
import { err, ok, type Result } from '@shared/result';

export type UpgradeTier = GearItemInfo['upgradeTier'];
export interface UpgradeCost {
  readonly inputs: readonly ItemStack[];
  readonly coins: number;
}
export interface UpgradeRules {
  readonly maxLevel: number;
  readonly bonusPercent: number;
  readonly costs: Readonly<Record<UpgradeTier, readonly UpgradeCost[]>>;
}
export type UpgradeError = BagError | XpError | 'GEAR_NOT_OWNED' | 'MAX_UPGRADE' | 'INSUFFICIENT_COINS';

export function gearStat(base: number, level: number, percent: number): number {
  // Split off the hundreds to avoid an unsafe intermediate product for safe integer bases.
  const increase = Math.floor(base / 100) * percent + Math.floor(((base % 100) * percent + 99) / 100);
  return base + Math.max(1, increase) * level;
}

export function upgradeGear(
  state: Readonly<PlayerState>, gearId: string, catalog: NewGameCatalog,
): Result<{ state: PlayerState; level: number; xp: number; levelsGained: number }, UpgradeError> {
  const gear = state.gear.find(({ id }) => id === gearId);
  if (!gear || !(Object.values(state.equipped).includes(gearId) ||
    state.bag.some((slot) => slot?.kind === 'gear' && slot.gearId === gearId))) return err('GEAR_NOT_OWNED');
  if (gear.upgrade >= catalog.upgrades.maxLevel) return err('MAX_UPGRADE');
  const item = getEntry(catalog.items, gear.defId);
  if (!item) return err('UNKNOWN_ITEM');
  if (item.kind !== 'gear' || !item.gear) return err('WRONG_ITEM_KIND');
  const cost = catalog.upgrades.costs[item.gear.upgradeTier][gear.upgrade];
  if (!cost) return err('INVALID_QUANTITY');
  if (state.coins < cost.coins) return err('INSUFFICIENT_COINS');

  const bag = applyBagChange(state, { add: [], remove: cost.inputs }, catalog);
  if (!bag.ok) return bag;
  const level = gear.upgrade + 1;
  const xp = catalog.progression.xpSources.upgrade;
  const gained = gainXp({
    ...bag.value.state,
    coins: state.coins - cost.coins,
    gear: bag.value.state.gear.map((instance) => instance.id === gearId ? { ...instance, upgrade: level } : instance),
  }, xp, catalog.progression);
  if (!gained.ok) return gained;
  return ok({ state: gained.value.state, level, xp, levelsGained: gained.value.levelsGained });
}
