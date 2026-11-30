# ADR-029 Shared UI foundations

Status: Accepted (2026-11-30, reviewed in PR #29)

- D81. `src/ui/tokens.css` defines the theme's raw values for color, spacing, radius, type, layers, motion, and controls. The minimum control target is 44 px. Reduced motion zeroes the transition duration. Element colors remain validated game data.
- D82. Shared framework-free Dialog, Button, Tabs, ListRow, Toast, and HudChip components serve the world panels and HUD. Dialog uses native modal behavior, D75 backdrop dismissal, focus trapping and return, and Esc. Buttons display and associate disabled reasons. Tabs use roving focus. Toast shows the newest feedback immediately and queues announcements through one live region.
- D83. Unit guards reject raw color and numeric layer literals in UI and scene CSS, and private dialog creation outside the shared Dialog component. Negative fixture cases exercise both guards.
- D84. Read the [engineering principles](../engineering-principles.md) alongside the [coding-agent prompt in the master plan](../master-plan.md#15-prompt-cho-coding-agent). This note adds the consolidated rules to the workflow in section 15.
- D85. Design tokens stay live CSS custom properties in development and production. The D72 packaging checks limit the total uncompressed size of all packaged stylesheets to 40 KB (40,000 bytes), alongside the payload and ZIP budgets. When adding M3 UI, prefer shared color roles such as surface, text, and accent. Explain any new component-specific color in the PR.
