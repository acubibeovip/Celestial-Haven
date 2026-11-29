import { craft, type CraftError, type CraftStation } from '@domain/crafting/craft';
import { countItem } from '@domain/inventory/checkBagInvariants';
import type { NewGameCatalog } from '@domain/player/types';
import type { SessionState } from './GameSession';

export interface CraftingRow {
  readonly recipeId: string;
  readonly outputs: readonly { itemId: string; quantity: number }[];
  readonly inputs: readonly { itemId: string; have: number; need: number }[];
  readonly xp: number;
  readonly firstTime: boolean;
  readonly reason: CraftError | undefined;
}

export function craftingRows(
  snapshot: Readonly<SessionState>, catalog: NewGameCatalog, station: CraftStation,
): CraftingRow[] {
  if (snapshot.phase !== 'playing') return [];
  const state = snapshot.player;
  const { craft: baseXp, craftFirstBonus } = catalog.progression.xpSources;
  return Object.values(catalog.recipes).flatMap((recipe) => {
    if (recipe?.station !== station) return [];
    const firstTime = !state.craftedRecipes.includes(recipe.id);
    // Use the transaction itself for capacity: consumed inputs can free output slots.
    const preview = craft(state, recipe, catalog);
    return [{
      recipeId: recipe.id,
      outputs: recipe.outputs,
      inputs: recipe.inputs.map(({ itemId, quantity }) => ({ itemId, have: countItem(state, itemId), need: quantity })),
      firstTime,
      xp: baseXp + (firstTime ? craftFirstBonus : 0),
      reason: preview.ok ? undefined : preview.error,
    }];
  });
}
