# ADR-026 Bag, equipment and M2 acceptance

Status: Accepted (2026-11-29, reviewed in PR #25)

- D69. The world HUD opens the Bag & Equipment dialog with its Bag button or the I key. The dialog shows 24 bag slots, three equipped slots, four hotbar slots, coins, and projected stats. Gear labels show the upgrade level.
- D69. Select a slot, then choose Equip, Unequip, Move, Assign to hotbar, or Clear hotbar slot. Moving takes a second slot selection. The application previews each command with the same domain rule the session uses. The dialog shows a reason when a rule blocks an action and renders the committed snapshot after dispatch.
- D69. The modal supports clicks and taps, Tab and arrow navigation, Esc, and focus restoration. It follows the Crafting panel's target size and reduced-motion rules. The world suspends input capture while the modal is open.
- D70. Gathering, mining, crafting, and upgrading award XP independently of the player's mode. T08 checks identical XP and level outcomes through the cap for the same command sequence in Peaceful and Adventure. M4 covers encounter XP parity.

## Amendment D75. Backdrop dismissal

Crafting and Upgrade, Bag & Equipment, and Sleep confirm share the same backdrop behavior. Both ends of the primary pointer gesture must hit the backdrop outside the dialog box. A drag or scroll that begins inside leaves the dialog open. The modal stays active until the click is consumed, so the world cannot receive that input.

Backdrop dismissal uses the existing close path and restores focus to the opener or the world. For Sleep this is equivalent to choosing No. The Back and No buttons and Esc still work. The full-screen menus and blocking content error screen are outside this behavior.
