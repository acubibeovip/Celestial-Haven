# M2 acceptance

| Check | Test file and name | Status |
| --- | --- | --- |
| T03 | `tests/unit/gathering.test.ts` · `T03 rejects a second harvest on day 1 and 100 spam commands grant yield and XP only once` | PASS. Repeated commands grant one yield and one XP award. |
| T04 | `tests/unit/gathering.test.ts` · `T04 res_stone_01 respawns exactly after 1 game days` and `T04 res_quartz_01 respawns exactly after 2 game days` | PASS. Mining rejects early attempts and becomes available on the required day. |
| T05 | `tests/unit/crafting.test.ts` · `T05 full-bag craft preserves the original reference, inputs, XP and craft history` and `T05 consumes ingredients before filling the slot they free in a full bag` | PASS. A craft needs room after consuming its inputs. |
| T06 | `tests/unit/upgrades.test.ts` · `T06 upgrades an equipped blade, pays exact costs, grants 15 XP and projects its bonus` and `T06 rejects missing ingots, 19 coins, max level and unowned gear without changing input` | PASS. Successful upgrades charge the exact costs and rejected upgrades leave state intact. |
| T07 | `tests/unit/equipment.test.ts` · `T07 preserves every gear instance across 1000 seeded sequences of 60 operations` | PASS. Every instance has exactly one location after each operation. |
| T08 | `tests/unit/m2-parity.test.ts` · `T08 both modes earn identical XP and levels from the same M2 commands through the cap` | PASS. Both modes reach level 10 with zero XP and ignore XP at the cap. |
| Full loop | `tests/e2e/bag-and-loop.spec.ts` · `M2 loop mines, sleeps, crafts two ingots, upgrades and re-equips in one Peaceful game` | PASS in the production iframe at `/itch-preview/`. The Bag confirms the spent materials, 80 coins, and the starter blade at +1. Power goes from 16 to 12 on unequip and returns to 16 on re-equip. |
| Bag actions | `tests/e2e/bag-and-loop.spec.ts` · `moves a stack and explains why a material cannot be assigned to the hotbar` (desktop and portrait touch). `tests/dev/bag-full.spec.ts` · `full bag shows Bag full and disables Unequip` | PASS. The full-bag case uses a dev fixture with a real LocalSession and the production panel. |

From the Village start at (24,8), go south to row 9 and west to Whisperwood. Continue west on Whisperwood row 12 to Crystal Hollow. The mining route follows row 12 west from the arrival. Use the same route in reverse to reach the Village at (3,9). Go east to column 5, then north to row 8 and east to the Farm. Follow the bed route in the [Farm blockout](../../tools/blockouts/map_farm.txt). After sleeping, return south to Farm row 8 before heading west. The Village arrival is at (36,8). Go south to row 9 and west to Crystal Hollow for the third copper yield. Return to the Village at (3,9) and go east along row 9 to approach the Forge at (26,8). The mining coordinates are in the [Crystal Hollow blockout](../../tools/blockouts/map_crystal_hollow.txt).

M3 covers the shop and coin sources. M4 covers encounter XP. M6 covers saving.

Run `npm run build` followed by `npm run test:e2e -- tests/e2e/bag-and-loop.spec.ts` for the production loop and Bag tests. Run `npm run test:prototype -- tests/dev/bag-full.spec.ts` for the full-bag case.
