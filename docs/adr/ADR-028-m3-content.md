# ADR-028 M3 content

Status: Accepted (owner-approved 2026-11-30)

Numbers are provisional. IDs follow [ADR-008](ADR-008-content-ids-and-validation.md). The dialogue below is the English source for `strings.en.json`.

## 1. Quest flow and gating (D76)

- Main M3 chain: q_arrive (Mira) -> q_gather (Mira) -> q_mine (Orin) -> q_craft (Orin)
  -> q_upgrade (Orin).
- Gating, the first locks on the D29 graph:
  - village -> whisperwood exit locked until q_arrive is completed;
    message "Mira wants to speak with you before you head into the forest."
  - whisperwood -> crystal_hollow exit locked until q_mine is accepted;
    message "Orin has the key to the Hollow. Find him at the forge."
- Return exits are never locked. A softlock test is required: from any reachable
  state, the next main quest is always obtainable.
- Defined but NOT offerable until their systems exist: q_pet (M5-01), q_farm (M5-02).
  Defined in M4: q_shrine, q_restore, q_epilogue.
  Never offer a quest that cannot be completed.

## 2. Objective semantics (D77)

- Kinds:
  - talk { npcId };
  - gather { itemId, count }: counts quantity from ResourceGathered events after
    acceptance; does NOT consume items;
  - craft { recipeId, count };
  - upgrade { minLevel } (any gear reaching +N after acceptance).
- Progress is tracked per player in PlayerState.quests; turn-in is a talk to the giver.
- Rewards are granted once via the reward ledger (key "quest:<id>").
- The grant is atomic: XP + coins + items. If the bag is full, turn-in is rejected
  with BAG_FULL and the quest stays completable.

## 3. Quest objectives and rewards

| Quest | Giver | Objective | XP | Coins | Items |
| --- | --- | --- | ---: | ---: | --- |
| `q_arrive` | Mira | talk Mira | 40 | 0 | — |
| `q_gather` | Mira | gather oak_log 3 + silverleaf 2 | 60 | 30 | mossweave_robe |
| `q_mine` | Orin | gather copper_ore 3 | 60 | 30 | — |
| `q_craft` | Orin | craft recipe_copper_ingot 1 | 50 | 40 | coal x2 |
| `q_upgrade` | Orin | upgrade minLevel 1 | 80 | 60 | iron_guard_mail |
| `q_pet` | Luma | befriend 1 creature (M5) | 80 | 40 | feather_charm |
| `q_farm` | Rowan | harvest 1 crop (M5, side) | 60 | 40 | silverleaf_pendant |
| `q_shrine` | Mira+Luma | Peaceful or Adventure (M4) | 250 | 0 | — |
| `q_restore` | Mira | flag shrine_restored (M4) | 150 | 200 | starlite_mantle |
| `q_epilogue` | Mira | epilogue (M4) | 0 | 0 | star_compass |

## 4. Friendship (D78)

`npcBond` ranges from 0 to 3.

- +1 when completing a quest given by that NPC.
- +1 once when the player has talked to that NPC on 3 distinct game days.
- Capped at 3. Each level unlocks that NPC's next greeting line. No gifts in v0.1.

## 5. NPCs, positions and schedules (D79)

Each NPC has positions { day, evening } (map + marker). Until the M5 clock, "day" is
used.

- Mira:  village square near the quest board / village well
- Orin:  village forge (beside the station) / village forge
- Rowan: farm field / village square
- Luma:  whisperwood lakeside / village (outside her study)
- Neris: village shop stall / village inn door

NPCs are non-blocking for movement in v0.1 (avoids softlocks); they are talked to via
the D55 interaction range.

## 6. Shop (D80) — Neris, fixed prices, unlimited stock

- Players can buy all 14 raw materials at ADR-017 price; woven_jerkin 60, copper_ring_coat 120,
  copper_band 50, moonpetal_brooch 150; silverleaf_tonic 15, moonpetal_draught 20.
- Players can sell any owned, unequipped item with price > 0 and kind != quest, at
  floor(price / 2). Starter gear (price 0) and quest items cannot be sold.
- Buy/sell are atomic transactions (coins + bag), previewed with the craftingView
  pattern.

## 7. English dialogue

Use `npc.<id>.greet.<0..3>` and `quest.<id>.<offer|progress|done>` for the keys.

### Mira

| Key | English source |
| --- | --- |
| `npc.mira.greet.0` | Welcome to Starbrook, Guardian. The light here has grown thin, but the people haven't given up. |
| `npc.mira.greet.1` | The children have started counting the lanterns again. That's your doing, you know. |
| `npc.mira.greet.2` | I keep a seat by the well for you. Old habit. I did the same for the last Guardian. |
| `npc.mira.greet.3` | Whatever the shrine holds, you won't face it alone. Starbrook stands with you. |
| `quest.q_arrive.offer` | Rest your feet a moment, then walk with me. I'll show you what's left of our village. |
| `quest.q_arrive.done` | Good. Whisperwood lies west. Be gentle with it; it remembers. |
| `quest.q_gather.offer` | Bring me word of the forest: three oak logs and two silverleaf. I want to see how you handle the wood. |
| `quest.q_gather.progress` | The forest is west of the square. Take your time. |
| `quest.q_gather.done` | Clean cuts, healthy leaves. Here, this robe was woven for travellers like you. |

### Orin

| Key | English source |
| --- | --- |
| `npc.orin.greet.0` | Mind the sparks. The forge has been cold too long. I'm still warming up, same as it. |
| `npc.orin.greet.1` | Your grip's improving. Tools can tell, you know. |
| `npc.orin.greet.2` | Put a spare hook by the door for your cloak. Don't make it a thing. |
| `npc.orin.greet.3` | Best apprentice I never asked for. Don't tell Mira I said that. |
| `quest.q_mine.offer` | The Hollow's open again. Fetch me three copper ore and I'll show you what this anvil can do. |
| `quest.q_mine.progress` | Copper glints orange in the rock. Three pieces, no more, no less. |
| `quest.q_mine.done` | Decent ore. Now let's turn rocks into something useful. |
| `quest.q_craft.offer` | Smelt one copper ingot here at the forge. Ore, coal, patience. |
| `quest.q_craft.progress` | Three ore and a lump of coal. The forge does the rest. |
| `quest.q_craft.done` | There. The first ingot's always the ugliest, and the one you remember. |
| `quest.q_upgrade.offer` | That weapon of yours could be better. Bring something up to +1. Costs are on the board, no surprises. |
| `quest.q_upgrade.progress` | Ingots, stone and a little coin. Then we talk. |
| `quest.q_upgrade.done` | Feel the balance? Take this mail. Iron, honest work. |

### Rowan

| Key | English source |
| --- | --- |
| `npc.rowan.greet.0` | Morning! Or is it afternoon? The fields don't mind either way. |
| `npc.rowan.greet.1` | Saw you in the woods yesterday. You walk like someone who's going to stay. |
| `npc.rowan.greet.2` | Saved you the first berries of the season. Don't tell the birds. |
| `npc.rowan.greet.3` | Whatever happens up at the shrine, there'll be soup here after. |
| `quest.q_farm.offer` | Those plots by the house have been waiting for someone. Plant something and bring in your first harvest. |
| `quest.q_farm.done` | Your first harvest! Take this pendant. My grandmother's, and she'd want it used. |

### Luma

| Key | English source |
| --- | --- |
| `npc.luma.greet.0` | Oh! A Guardian. Hold still. No, keep moving, I want to see how the wildlife reacts. |
| `npc.luma.greet.1` | My notes on you are getting thicker than my notes on the moss. That's a compliment. |
| `npc.luma.greet.2` | I named a beetle after you. It's very determined. |
| `npc.luma.greet.3` | I've chased the shrine marks for years. I'm glad I'm chasing them with you. |
| `quest.q_pet.offer` | Creatures here trust slowly. Earn one's friendship and tell me everything. |
| `quest.q_pet.done` | Look at them follow you! A feather charm, for good luck and better notes. |

### Neris

| Key | English source |
| --- | --- |
| `npc.neris.greet.0` | Neris: trader and occasional mapmaker. If Starbrook has it, I can find it. |
| `npc.neris.greet.1` | You're becoming a regular. Regulars get my good jokes. |
| `npc.neris.greet.2` | I marked a shortcut on your map. Don't tell anyone; it's my best one. |
| `npc.neris.greet.3` | Fair prices for a fair friend. Same as always, but I mean it more now. |
| `shop.greet` | Fixed prices, honest scales. What do you need? |
