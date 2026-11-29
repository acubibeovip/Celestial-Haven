import { expect, test } from 'vitest';
import { createContentRegistry } from '@application/ContentRegistry';
import { craftingRows } from '@application/craftingView';
import { createNewGameCatalog } from '@application/createNewGameCatalog';
import type { SessionState } from '@application/GameSession';
import { createNewGame } from '@domain/player/newGame';
import type { BagSlot } from '@domain/inventory/types';
import { readBundledContent } from '../../src/infrastructure/content/readBundledContent';

const content = createContentRegistry(readBundledContent());
if (!content.ok) throw new Error(JSON.stringify(content.error));
const catalog = createNewGameCatalog(content.value);
const started = createNewGame({ heroId: 'hero_storm_monk', mode: 'peaceful' }, catalog, { mapId: 'map_farm', x: 0, y: 0 });
if (!started.ok) throw new Error(started.error);
const initial = started.value;

function snapshot(bag = initial.bag, craftedRecipes: string[] = []): SessionState {
  return { phase: 'playing', player: { ...initial, bag, craftedRecipes }, world: { day: 1, resourceNodes: {} } };
}

const stack = (itemId: string, quantity: number) => ({ kind: 'stack', itemId, quantity } as const);
const ids = (suffixes: string[]) => suffixes.map((suffix) => `recipe_${suffix}`);

test('filters Forge and Workbench recipes in ADR-017 order and previews missing ingredients and first XP', () => {
  const workbench = craftingRows(snapshot(), catalog, 'workbench');
  const forge = craftingRows(snapshot(), catalog, 'forge');
  expect(workbench.map(({ recipeId }) => recipeId)).toEqual(ids([
    'plank', 'woven_cloth', 'quartz_lens', 'star_lantern', 'silverleaf_tonic', 'moonpetal_draught',
  ]));
  expect(forge.map(({ recipeId }) => recipeId)).toEqual(ids([
    'copper_ingot', 'iron_ingot', 'starlite_ingot', 'ironheart_blade', 'ironwood_longbow', 'prism_focus',
    'starlite_edge', 'starlite_bow', 'starlite_focus',
  ]));
  expect([...workbench, ...forge].every(({ reason }) => reason === 'INSUFFICIENT_ITEMS')).toBe(true);
  expect(workbench[0]).toMatchObject({
    outputs: [{ itemId: 'item_plank', quantity: 1 }],
    inputs: [{ itemId: 'item_oak_log', have: 0, need: 2 }],
    firstTime: true, xp: 30, reason: 'INSUFFICIENT_ITEMS',
  });
  expect(forge[0]?.inputs).toEqual([{ itemId: 'item_copper_ore', have: 0, need: 3 }, { itemId: 'item_coal', have: 0, need: 1 }]);
  expect(craftingRows({ phase: 'menu' }, catalog, 'forge')).toEqual([]);
});

test('previews BAG_FULL and allows a repeat craft when ingredients free an output slot', () => {
  const full: BagSlot[] = [stack('item_oak_log', 3), ...Array<BagSlot>(23).fill(stack('item_coal', 99))];
  const before = snapshot(full);
  const original = structuredClone(before);
  expect(craftingRows(before, catalog, 'workbench')[0]).toMatchObject({
    inputs: [{ itemId: 'item_oak_log', have: 3, need: 2 }], reason: 'BAG_FULL', xp: 30,
  });
  expect(before).toEqual(original);
  const freesSlot = [stack('item_oak_log', 2), ...full.slice(1)];
  expect(craftingRows(snapshot(freesSlot, ['recipe_plank']), catalog, 'workbench')[0]).toMatchObject({
    inputs: [{ itemId: 'item_oak_log', have: 2, need: 2 }], reason: undefined, xp: 10, firstTime: false,
  });
});
