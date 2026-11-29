# ADR-025 Gear upgrades

Status: Accepted (2026-11-29, reviewed in PR #24)

The costs, bonuses, and starter coins remain provisional.

- D64. `upgrades.json` defines +1 through +3 for each of copper, iron, and starlite. Each input references a material and all input quantities and coin costs are positive integers. Costs follow [ADR-017 §5](ADR-017-m2-content.md#5-upgrades).
- D65. Each listed gear stat gains `max(1, floor((base × bonusPercent + 99) / 100))` per upgrade. The current rate is 15%. Only equipped gear contributes to the player’s projected stats.
- D66. The rule checks ownership, the cap, and coins, then stages material removal, coin payment, the new gear level, and the XP award in a single transaction. The upgrade is deterministic. A failed step leaves the snapshot intact.
- D67. New Game grants 100 provisional starter coins until M3 adds coin sources.
- D68. `UpgradeGear { gearId }` requires a forge on the current map. LocalSession commits before emitting `GearUpgraded { gearId, level, xp, levelsGained }`. The Forge tab uses the same rule for enablement. A blocked upgrade can still show the stat change for the next level. A future NetworkSession server must also verify proximity.
