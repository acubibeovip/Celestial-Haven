# ADR-029 Shared UI foundations

Status: Proposed

- D81. `src/ui/tokens.css` defines the theme's raw values for color, spacing, radius, type, layers, motion, and controls. The minimum control target is 44 px. Reduced motion zeroes the transition duration. Element colors remain validated game data. Vite inlines immutable values in production to keep the CSS bundle small. Runtime overrides, control sizing, and the Toast timing properties stay available as custom properties.
- D82. Shared framework-free Dialog, Button, Tabs, ListRow, Toast, and HudChip components serve the world panels and HUD. Dialog uses native modal behavior, D75 backdrop dismissal, focus trapping and return, and Esc. Buttons display and associate disabled reasons. Tabs use roving focus. Toast shows the newest feedback immediately and queues announcements through one live region.
- D83. Unit guards reject raw color and numeric layer literals in UI and scene CSS, and private dialog creation outside the shared Dialog component. Negative fixture cases exercise both guards.
- D84. Read the [engineering principles](../engineering-principles.md) alongside the [coding-agent prompt in the master plan](../master-plan.md#15-prompt-cho-coding-agent). This note adds the consolidated rules to the workflow in section 15.
