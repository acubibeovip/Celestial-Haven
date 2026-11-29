import { createContentRegistry } from '../../../src/application/ContentRegistry';
import { createNewGameCatalog } from '../../../src/application/createNewGameCatalog';
import { LocalSession } from '../../../src/application/LocalSession';
import { START_MAP_ID } from '../../../src/application/MapCatalog';
import { readBundledContent } from '../../../src/infrastructure/content/readBundledContent';
import { mountBagPanel } from '../../../src/ui/bagPanel';
import '../../../src/ui/menu.css';
import '../../../src/game/scenes/world.css';

const content = createContentRegistry(readBundledContent());
if (!content.ok) throw new Error(JSON.stringify(content.error));
const { text } = content.value;
const catalog = createNewGameCatalog(content.value);
const nodes = Array.from({ length: 3 }, (_, i) => ({
  id: `res_test_${i}`, itemId: 'item_oak_log', kind: 'gather' as const, quantity: 8, respawnDays: 1,
}));
const oak = catalog.items.item_oak_log!;
const fixtureCatalog = {
  ...catalog, items: { ...catalog.items, [oak.id]: { ...oak, stackMax: 1 } },
  resourceNodes: Object.fromEntries(nodes.map((node) => [node.id, node])),
};
const session = new LocalSession(fixtureCatalog, new Map([[START_MAP_ID, {
  spawns: new Map([['default', { mapId: START_MAP_ID, x: 0, y: 0 }]]),
  exits: new Map(), stations: new Set(), hasBed: false, resourceNodeIds: new Set(nodes.map(({ id }) => id)),
}]]));
const started = session.dispatch({ type: 'NewGame', heroId: 'hero_storm_monk', mode: 'peaceful' });
if (!started.ok) throw new Error(started.error);
for (const { id } of nodes) {
  const result = session.dispatch({ type: 'Gather', nodeId: id });
  if (!result.ok) throw new Error(result.error);
}
const open = document.createElement('button');
open.textContent = text('ui.bag.open');
document.body.append(open);
const panel = mountBagPanel(open, session, fixtureCatalog, text, (id) => {
  const item = content.value.items.get(id);
  return item ? text(item.nameKey) : id;
}, true);
open.addEventListener('click', () => panel.open());
