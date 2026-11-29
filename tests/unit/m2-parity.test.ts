import { expect, test } from 'vitest';
import { createContentRegistry } from '@application/ContentRegistry';
import { createNewGameCatalog } from '@application/createNewGameCatalog';
import type { Mode, SessionCommand } from '@application/GameSession';
import { LocalSession } from '@application/LocalSession';
import { START_MAP_ID } from '@application/MapCatalog';
import { readBundledContent } from '../../src/infrastructure/content/readBundledContent';

test('T08 both modes earn identical XP and levels from the same M2 commands through the cap', () => {
  const content = createContentRegistry(readBundledContent());
  if (!content.ok) throw new Error(JSON.stringify(content.error));
  const catalog = createNewGameCatalog(content.value);
  const nodes = [
    { id: 'res_ore', kind: 'mine', itemId: 'item_copper_ore', quantity: 6, respawnDays: 1 },
    { id: 'res_coal', kind: 'mine', itemId: 'item_coal', quantity: 2, respawnDays: 1 },
    { id: 'res_stone', kind: 'mine', itemId: 'item_stone', quantity: 2, respawnDays: 1 },
    { id: 'res_oak', kind: 'gather', itemId: 'item_oak_log', quantity: 2, respawnDays: 1 },
  ] as const;
  const fixtureCatalog = { ...catalog, resourceNodes: Object.fromEntries(nodes.map((node) => [node.id, node])) };
  const maps = new Map([[START_MAP_ID, {
    spawns: new Map([['default', { mapId: START_MAP_ID, x: 0, y: 0 }]]),
    exits: new Map(), hasBed: true, stations: new Set(['forge', 'workbench'] as const),
    resourceNodeIds: new Set(nodes.map(({ id }) => id)),
  }]]);

  function run(mode: Mode) {
    const session = new LocalSession(fixtureCatalog, maps);
    const samples: { level: number; xp: number }[] = [];
    const dispatch = (command: SessionCommand) => {
      expect(session.dispatch(command), JSON.stringify(command)).toEqual({ ok: true, value: undefined });
      const state = session.snapshot();
      if (state.phase !== 'playing') throw new Error('Expected playing');
      samples.push({ level: state.player.level, xp: state.player.xp });
    };
    dispatch({ type: 'NewGame', heroId: 'hero_storm_monk', mode });
    for (const { id } of nodes) dispatch({ type: 'Gather', nodeId: id });
    dispatch({ type: 'Craft', recipeId: 'recipe_copper_ingot' });
    dispatch({ type: 'Craft', recipeId: 'recipe_copper_ingot' });
    dispatch({ type: 'UpgradeGear', gearId: 'g1' });
    for (let day = 0; day < 300; day++) {
      dispatch({ type: 'EndDay' });
      dispatch({ type: 'Gather', nodeId: 'res_oak' });
      dispatch({ type: 'Craft', recipeId: 'recipe_plank' });
    }
    return samples;
  }

  const peaceful = run('peaceful');
  expect(peaceful[7]).toEqual({ level: 1, xp: 77 });
  expect(peaceful.at(-1)).toEqual({ level: 10, xp: 0 });
  expect(run('adventure')).toEqual(peaceful);
});
