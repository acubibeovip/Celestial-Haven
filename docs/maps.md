# Author a Tiled map

1. Create a finite, orthogonal map with a 32 × 32 pixel tile size. Use the map ID as the JSON filename, such as `map_farm.json`. Use the dimensions in [ADR-010](adr/ADR-010-mvp-scope.md). Star Shrine may be up to 20 × 16 tiles.
2. Embed the tilesets in the map in Tiled. Export Tiled JSON with tile data stored as an uncompressed array. Create `ground`, `decor`, and `collision` tile layers, then a `markers` object layer in that order. Keep the layers aligned to the origin. Each tile layer must cover the full map. Leave `decor` empty if needed. In `collision`, zero is walkable and every non-zero tile is solid.
3. In `markers`, use Tiled’s **Insert Point** tool. Set the point object's **Name** and add a **string custom property** named `type`, distinct from Tiled’s built-in object type. Set it to `spawn` or `exit`. Give spawns unique names and name one `default`. On exits, add the string custom properties `targetMap` and `targetSpawn`, using the target map’s filename stem and the target spawn's exact name.
4. Give each resource a `type` of `resource` and a string `node` property with its `res_` ID. Place each node exactly once. Gather nodes belong in Whisperwood and mine nodes in Crystal Hollow. Set the Farm bed's `type` to `bed`. Resource and bed markers must be reachable from the default spawn and clear of solid, spawn, and exit tiles.
4. Put each point inside the map on a walkable tile. Make each spawn and exit reachable from `default` through tiles sharing an edge. Save the exported map files together under `src/content/maps/` so the validator can resolve cross-map exits.

Run `npm run validate:maps` from the repository root. To validate a map set in a separate folder, run `npm run validate:maps -- --dir <folder>`. Errors identify the file, JSON path, and diagnostic code. The build rejects wrong dimensions or layer order, missing tile data, infinite chunks, external tilesets, unsupported markers, solid or unreachable marker placements, and broken exit targets.

For the scale prototype, run `npm run dev` and open the dev URL with `?proto`. Click or tap a walkable tile to place the hero. Press **G** for grid, **C** for solid tiles, **S** to swap 48/64 px sprite cells, and **B** for the 20 × 12 px feet box. The cell comparison is temporary, pending the real-art check in M0-03b.

For generated blockouts, edit the ASCII layout and marker table in `tools/blockouts/`, then run `npm run generate:maps`. CI checks the generated output with `npm run check:maps`. To replace a blockout with Tiled-authored JSON, remove that map’s ASCII file in the same change. Keep each spawn at least three tiles from every exit by Chebyshev distance (the larger of the horizontal and vertical tile distances). Place each arrival spawn at least three tiles inward from its matching exit.

Place map-to-map exits in one- or two-tile openings in the outer border wall. A building or shrine entrance may use a door in a structure wall. Mark the exit tile in the opening. This is a layout convention for map authors.

For crafting, add a point with string properties `type: station` and `station: forge` or `station: workbench`. Place each once, with the forge in Starbrook Village and the workbench inside the Farm house within four tiles of the bed. Use a clear, reachable tile away from spawn and exit tiles. [ADR-024](adr/ADR-024-crafting-rules.md)
