import { expect, test, vi } from 'vitest';
import { createContentRegistry } from '@application/ContentRegistry';
import { createNewGameCatalog } from '@application/createNewGameCatalog';
import { LocalSession } from '@application/LocalSession';
import { upgradeRows } from '@application/upgradeView';
import { craft } from '@domain/crafting/craft';
import { equip, unequip } from '@domain/equipment/equipment';
import { applyBagChange } from '@domain/inventory/applyBagChange';
import { checkBagInvariants, countItem } from '@domain/inventory/checkBagInvariants';
import { moveSlot } from '@domain/inventory/layout';
import { createNewGame } from '@domain/player/newGame';
import type { PlayerState } from '@domain/player/types';
import { projectStats } from '@domain/progression/projectStats';
import { gearStat, upgradeGear } from '@domain/upgrade/upgradeGear';
import type { Result } from '@shared/result';
import { validateContent } from '../../src/content/validate';
import { readBundledContent } from '../../src/infrastructure/content/readBundledContent';
import { loadWorldMaps, readBundledMaps } from '../../src/infrastructure/maps/loadWorldMaps';
import { randomForSeed } from '../helpers/seededRandom';

function unwrap<T, E>(result: Result<T, E>): T {
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return result.value;
}

const files = readBundledContent();
const registry = unwrap(createContentRegistry(files));
const catalog = createNewGameCatalog(registry);
const newGame = { type: 'NewGame', heroId: 'hero_storm_monk', mode: 'peaceful' } as const;
const village = 'map_starbrook_village';
const loc = { mapId: village, x: 784, y: 280 };
const add = (state: PlayerState, ...entries: [string, number][]) => unwrap(applyBagChange(state, {
  add: entries.map(([itemId, quantity]) => ({ itemId, quantity })), remove: [],
}, catalog)).state;
const start = () => unwrap(createNewGame(newGame, catalog, loc));
const ready = () => add(start(), ['item_copper_ingot', 2], ['item_stone', 2]);
const command = { type: 'UpgradeGear', gearId: 'g1' } as const;
const statKeys = ['maxHp', 'maxMana', 'power', 'guard'] as const;

test('upgrade content matches all ADR-017 costs and covers all 20 materials with recipes', () => {
  expect(catalog.upgrades).toEqual({
    maxLevel: 3, bonusPercent: 15,
    costs: Object.fromEntries(['copper', 'iron', 'starlite'].map((tier) => [
      tier, [['stone', 2, 20], ['quartz', 1, 50], ['quartz_lens', 1, 100]].map(([suffix, quantity, coins], i) => ({
        coins, inputs: [{ itemId: `item_${tier}_ingot`, quantity: i + 2 }, { itemId: `item_${suffix}`, quantity }],
      })),
    ])),
  });
  const materials = [...registry.items.values()].filter(({ kind }) => kind === 'material').map(({ id }) => id);
  expect(materials).toHaveLength(20);
  const used = new Set([
    ...[...registry.recipes.values()].flatMap(({ inputs }) => inputs),
    ...Object.values(catalog.upgrades.costs).flatMap((tier) => tier.flatMap(({ inputs }) => inputs)),
  ].map(({ itemId }) => itemId));
  expect(materials.filter((id) => !used.has(id))).toEqual([]);
});

test.each([
  ['unknown input', 'MISSING_REF', '$.costs.copper[0].inputs[0].itemId'],
  ['non-material input', 'SCHEMA', '$.costs.copper[0].inputs[0].itemId'],
  ['zero quantity', 'SCHEMA', '$.costs.copper[0].inputs[0].quantity'],
  ['zero coins', 'SCHEMA', '$.costs.copper[0].coins'],
  ['missing level', 'SCHEMA', '$.costs.copper'],
  ['missing tier', 'SCHEMA', '$.costs.iron'],
] as const)('upgrades validator rejects %s', (scenario, code, path) => {
  const upgrades = structuredClone(registry.upgrades);
  const cost = upgrades.costs.copper[0];
  const input = cost.inputs[0]!;
  if (scenario === 'unknown input') input.itemId = 'item_missing';
  if (scenario === 'non-material input') input.itemId = 'item_training_blade';
  if (scenario === 'zero quantity') input.quantity = 0;
  if (scenario === 'zero coins') cost.coins = 0;
  if (scenario === 'missing level') upgrades.costs.copper.pop();
  if (scenario === 'missing tier') Reflect.deleteProperty(upgrades.costs, 'iron');
  expect(validateContent({ ...files, 'upgrades.json': upgrades })).toEqual({
    ok: false, error: [expect.objectContaining({ code, path, file: 'upgrades.json' })],
  });
});

test('integer D65 matches Math.ceil for bases 1–200 and keeps a minimum bonus for a present zero stat', () => {
  for (let base = 0; base <= 200; base++) {
    for (let level = 0; level <= 3; level++) {
      expect(gearStat(base, level, 15), `base ${base}, upgrade ${level}`).toBe(base + Math.max(1, Math.ceil(base * 0.15)) * level);
    }
  }
});

test('projectStats at +0 through +3 matches the reference formula for all 20 gear definitions', () => {
  const heroIds = { close: 'hero_storm_monk', ranged: 'hero_starfall_archer', support: 'hero_aurora_priestess' };
  const gearItems = [...registry.items.values()].filter((item) => item.kind === 'gear');
  expect(gearItems).toHaveLength(20);
  for (const { id, gear } of gearItems) {
    if (!gear) throw new Error(id);
    const template = gear.template ?? 'close';
    const base = catalog.templates[template]!.base;
    for (let upgrade = 0; upgrade <= 3; upgrade++) {
      const state = {
        ...start(), heroId: heroIds[template],
        equipped: { [gear.slot]: 'test' }, gear: [{ id: 'test', defId: id, upgrade }],
      };
      const expected = { ...base };
      for (const key of statKeys) {
        const value = gear.stats[key];
        if (value !== undefined) expected[key] += value + Math.max(1, Math.ceil(value * 0.15)) * upgrade;
      }
      expect(unwrap(projectStats(state, catalog)), `${id} +${upgrade}`).toEqual(expected);
    }
  }
});

test('T06 upgrades an equipped blade, pays exact costs, grants 15 XP and projects its bonus', () => {
  const state = ready();
  const original = structuredClone(state);
  const result = unwrap(upgradeGear(state, 'g1', catalog));
  expect(result).toMatchObject({ level: 1, xp: 15, levelsGained: 0, state: { coins: 80, xp: 15 } });
  expect(countItem(result.state, 'item_copper_ingot')).toBe(0);
  expect(countItem(result.state, 'item_stone')).toBe(0);
  expect(unwrap(projectStats(result.state, catalog)).power).toBe(16);
  expect(state).toEqual(original);
});

test('T06 rejects missing ingots, 19 coins, max level and unowned gear without changing input', () => {
  const maxed = ready();
  maxed.gear[0]!.upgrade = 3;
  for (const [state, id, error] of [
    [add(start(), ['item_stone', 2]), 'g1', 'INSUFFICIENT_ITEMS'],
    [{ ...ready(), coins: 19 }, 'g1', 'INSUFFICIENT_COINS'],
    [maxed, 'g1', 'MAX_UPGRADE'],
    [ready(), 'missing', 'GEAR_NOT_OWNED'],
  ] as const) {
    const before = structuredClone(state);
    let current = state;
    const result = upgradeGear(current, id, catalog);
    if (result.ok) current = result.value.state;
    expect(result).toEqual({ ok: false, error });
    expect(current).toBe(state);
    expect(state).toEqual(before);
  }
});

test('a bag upgrade affects equipped stats only after equipping the upgraded piece', () => {
  const state = unwrap(unequip(ready(), 'mainHand'));
  const before = unwrap(projectStats(state, catalog));
  const result = unwrap(upgradeGear(state, 'g1', catalog));
  expect(unwrap(projectStats(result.state, catalog))).toEqual(before);
  const equipped = unwrap(equip(result.state, 'g1', catalog));
  expect(unwrap(projectStats(equipped, catalog)).power).toBe(before.power + 4);
  expect(checkBagInvariants(equipped, catalog)).toEqual([]);
});

test('preview uses snapshot ordering, exact costs, blocked reasons and before/after stats', () => {
  const view = (player: PlayerState) => upgradeRows({ phase: 'playing', player, world: { day: 1, resourceNodes: {} } }, catalog);
  expect(view(start())[0]).toMatchObject({
    gearId: 'g1', level: 0, coins: { have: 100, need: 20 }, reason: 'INSUFFICIENT_ITEMS',
    stats: [{ stat: 'power', before: 15, after: 16 }],
  });
  expect(view(ready())[0]).toMatchObject({ reason: undefined, stats: [{ stat: 'power', before: 15, after: 16 }] });
  const bagged = unwrap(unequip(ready(), 'mainHand'));
  expect(view(bagged).map(({ gearId }) => gearId)).toEqual(['g2', 'g1']);
  expect(view(bagged)[1]).toMatchObject({ stats: [{ stat: 'power', before: 3, after: 4 }] });
  bagged.gear[0]!.upgrade = 3;
  expect(view(bagged)[1]).toMatchObject({ reason: 'MAX_UPGRADE', stats: [], coins: undefined });
});

const fixtureNodes = [
  { id: 'res_test_ingot', itemId: 'item_copper_ingot', kind: 'gather', quantity: 9, respawnDays: 1 },
  { id: 'res_test_stone', itemId: 'item_stone', kind: 'gather', quantity: 2, respawnDays: 1 },
  { id: 'res_test_quartz', itemId: 'item_quartz', kind: 'gather', quantity: 1, respawnDays: 1 },
  { id: 'res_test_lens', itemId: 'item_quartz_lens', kind: 'gather', quantity: 1, respawnDays: 1 },
] as const;

test('session fails closed off the forge and commits before GearUpgraded; coin rejection leaves the snapshot intact', () => {
  const maps = new Map(unwrap(loadWorldMaps(readBundledMaps(), registry.resourceNodes)));
  maps.set(village, { ...maps.get(village)!, resourceNodeIds: new Set(fixtureNodes.map(({ id }) => id)) });
  const session = new LocalSession({ ...catalog, resourceNodes: Object.fromEntries(fixtureNodes.map((node) => [node.id, node])) }, maps);
  expect(session.dispatch(command)).toEqual({ ok: false, error: 'NOT_PLAYING' });
  unwrap(session.dispatch(newGame));
  for (const { id } of fixtureNodes) unwrap(session.dispatch({ type: 'Gather', nodeId: id }));
  const listener = vi.fn(() => session.snapshot());
  session.subscribe(listener);
  unwrap(session.dispatch(command));
  const after = session.snapshot();
  expect(after).toMatchObject({ phase: 'playing', player: { coins: 80, xp: 31 } });
  expect(listener).toHaveBeenCalledExactlyOnceWith({ type: 'GearUpgraded', gearId: 'g1', level: 1, xp: 15, levelsGained: 0 });
  expect(listener.mock.results[0]?.value).toBe(after);

  unwrap(session.dispatch(command));
  const beforeCoins = session.snapshot();
  listener.mockClear();
  expect(session.dispatch(command)).toEqual({ ok: false, error: 'INSUFFICIENT_COINS' });
  expect(session.snapshot()).toBe(beforeCoins);
  expect(listener).not.toHaveBeenCalled();

  unwrap(session.dispatch({ type: 'EnterExit', exitName: 'to_farm' }));
  const farm = session.snapshot();
  listener.mockClear();
  expect(session.dispatch(command)).toEqual({ ok: false, error: 'NO_STATION_ON_MAP' });
  maps.delete('map_farm');
  expect(session.dispatch(command)).toEqual({ ok: false, error: 'NO_STATION_ON_MAP' });
  expect(session.snapshot()).toBe(farm);
  expect(listener).not.toHaveBeenCalled();
});

const operations = ['upgrade', 'craft', 'equip', 'unequip', 'add', 'remove', 'move'] as const;
type Operation = typeof operations[number];
const gearSlots = ['mainHand', 'body', 'accessory'] as const;
const tracked = [
  'item_copper_ingot', 'item_stone', 'item_quartz', 'item_quartz_lens', 'item_oak_log', 'item_plank',
  'item_training_blade', 'item_traveler_tunic',
];

function randomOperation(state: PlayerState, operation: Operation, random: ReturnType<typeof randomForSeed>) {
  const gearId = random(5) === 0 ? 'missing' : `g${random(2) + 1}`;
  const quantity = random(8);
  const itemId = tracked[random(5)]!;
  switch (operation) {
    case 'upgrade': {
      const result = upgradeGear(state, gearId, catalog);
      return result.ok ? result.value.state : undefined;
    }
    case 'craft': {
      const result = craft(state, catalog.recipes.recipe_plank!, catalog);
      return result.ok ? result.value.state : undefined;
    }
    case 'equip': {
      const result = equip(state, gearId, catalog);
      return result.ok ? result.value : undefined;
    }
    case 'unequip': {
      const result = unequip(state, gearSlots[random(gearSlots.length)]!);
      return result.ok ? result.value : undefined;
    }
    case 'add':
    case 'remove': {
      const result = applyBagChange(state, {
        add: [], remove: [], [operation]: [{ itemId, quantity }],
      }, catalog);
      return result.ok ? result.value.state : undefined;
    }
    case 'move': {
      const result = moveSlot(state, random(25), random(25), catalog);
      return result.ok ? result.value : undefined;
    }
  }
}

test('T06 preserves costs, ownership and rollback over 1000 seeded sequences of 40 mixed operations', () => {
  const summary = Object.fromEntries(operations.map((op) => [op, { success: 0, rejected: 0 }])) as
    Record<Operation, { success: number; rejected: number }>;
  for (let seed = 1; seed <= 1000; seed++) {
    const random = randomForSeed(seed);
    let state = add(start(), ['item_copper_ingot', 9], ['item_stone', 4], ['item_quartz', 2],
      ['item_quartz_lens', 1], ['item_oak_log', 4]);
    for (let step = 1; step <= 40; step++) {
      const operation = operations[random(operations.length)]!;
      try {
        const original = state;
        const before = JSON.stringify(original);
        const counts = tracked.map((id) => countItem(original, id));
        const next = randomOperation(original, operation, random);
        if (next) {
          summary[operation].success++;
          state = next;
        } else {
          summary[operation].rejected++;
          if (state !== original) throw new Error('Rejection replaced the snapshot.');
        }
        if (JSON.stringify(original) !== before) throw new Error('Operation mutated its input.');
        const violations = checkBagInvariants(state, catalog);
        if (violations.length) throw new Error(violations.join(' '));
        if (state.coins < 0 || state.gear.some(({ upgrade }) => upgrade < 0 || upgrade > 3)) {
          throw new Error('Invalid coins or gear level.');
        }
        const changed = state.gear.filter((gear, index) => gear.upgrade !== original.gear[index]?.upgrade);
        if (next && operation === 'upgrade') {
          const piece = changed[0];
          if (!piece || changed.length !== 1 || state.gear.length !== original.gear.length) throw new Error('Expected exactly one upgraded piece.');
          const previous = original.gear.find(({ id }) => id === piece.id);
          if (!previous || piece.upgrade !== previous.upgrade + 1) throw new Error('Expected increment by one.');
          const tier = catalog.items[piece.defId]?.gear?.upgradeTier;
          const cost = tier && catalog.upgrades.costs[tier][previous.upgrade];
          if (!cost || original.coins - state.coins !== cost.coins) throw new Error('Incorrect coin cost.');
          for (const [index, id] of tracked.entries()) {
            const expected = cost.inputs.filter(({ itemId }) => itemId === id).reduce((total, { quantity: amount }) => total + amount, 0);
            if (id === 'item_training_blade' || id === 'item_traveler_tunic') continue;
            if (counts[index]! - countItem(state, id) !== expected) throw new Error(`Incorrect material cost for ${id}.`);
          }
        } else if (changed.length || state.coins !== original.coins) {
          throw new Error('Only upgrading can change an upgrade level or spend coins.');
        }
      } catch (error) {
        throw new Error(`Seed ${seed}, step ${step} (${operation}): ${String(error)}`, { cause: error });
      }
    }
  }
  for (const { success, rejected } of Object.values(summary)) {
    expect(success).toBeGreaterThan(0);
    expect(rejected).toBeGreaterThan(0);
  }
  console.log('T06: 1000 sequences × 40 operations (40000 steps).', JSON.stringify(summary));
}, 20_000);
