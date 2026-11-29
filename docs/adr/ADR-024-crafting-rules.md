# ADR-024 Crafting rules and recipes

Status: Accepted (2026-11-29, reviewed in PR #22/#23)

## D58 Recipe content

The six processed materials, two consumables, Star Lantern, and recipes R01–R15 follow [ADR-017](ADR-017-m2-content.md). Item and recipe IDs use the established prefixes. Each recipe uses `forge` or `workbench` and names its primary output in its ID. Each gear output has quantity 1. Processed materials and both consumables use stackMax 99. Star Lantern has price 0 and stackMax 1.

The v0.1 schema only accepts `requirement: null`. The domain rejects any other value with `REQUIREMENT_UNSUPPORTED`. M4 defines recipe requirements and decides whether to gate Star Lantern behind the shrine quest. Schema widening and the corresponding domain checks must land in the same PR.

## D59 First-time record

New Game starts with an empty `craftedRecipes` array. Successful crafts record the recipe ID in a unique list sorted by ID.

## D60 Atomic craft

`craft(state, recipe, catalog)` stages input consumption and both stack and gear outputs through `applyBagChange`. It then calls `gainXp` with the craft award plus the bonus if the recipe was absent from the incoming state's `craftedRecipes`. The rule returns the new state, created gear IDs, configured XP award, levels gained, and first-time flag. If either step fails, the caller retains the original state.

## D61 Session command

`Craft { recipeId }` requires the playing phase, a known recipe, and a current map with the required station. An unknown recipe returns `UNKNOWN_RECIPE`. A missing map or station returns `NO_STATION_ON_MAP`. The loader derives station sets from validated map markers.

LocalSession commits the new snapshot before emitting `ItemCrafted { recipeId, outputs, createdGearIds, xp, levelsGained, firstTime }`. Rejection leaves the snapshot reference intact and emits no event. The local client checks proximity when opening the station panel. A future NetworkSession server must verify proximity independently.

## D62 Station markers

A Tiled point with `type: station` has a string `station` property of `forge` or `workbench`. Orin's forge is unique and belongs in Starbrook Village. The workbench is unique and belongs inside the Farm house, within Chebyshev distance four of its bed. The Farm blockout house interior uses columns 5–8 and rows 3–5. Update the placement bounds if the house moves. The markers must be walkable, reachable from the default spawn, and clear of spawn and exit tiles. ASCII blockouts use `C` and a `station NAME` table entry.

## D63 Crafting panel

E or the touch Interact button opens the nearest in-range station. The dialog shows recipes in the order of the ADR-017 data, with outputs, ingredient counts, and first-craft XP. A pure view model uses the same staged domain transaction as the Craft command to preview ingredient and capacity failures. After a committed `ItemCrafted` event, the rows and HUD refresh from the snapshot and the live region announces the output and XP. The dialog traps focus, supports Tab and vertical arrows, closes with Esc, and scrolls on portrait touch screens. World input is suspended while it is open.
