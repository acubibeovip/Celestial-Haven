# Engineering principles

Apply these rules to each Celestial Haven task. Use the master plan and the relevant accepted ADRs for scope and decisions.

| Area | Rules |
| --- | --- |
| Domain | Keep rules pure and independent of Phaser, DOM, storage, and network. Keep guards fail-closed. |
| Transactions | Stage all changes atomically. A rejection preserves the same state reference and emits nothing. Commit the deep-frozen snapshot before emitting events. |
| Previews | Run the actual domain rule on the current snapshot to derive availability, disabled reasons, and projected outcomes. |
| Content | Define game content in data and validate it before use. Keep IDs, references, and declared budgets in the validator and conformance tests. |
| UI | Reuse the framework-free components in `src/ui/components/` and design tokens in `src/ui/tokens.css`. Use validated strings and data-driven element colors. Render session-derived UI when state changes. Restrict frame updates to scene rendering and positioning of world-space feedback. |
| Performance | Keep the production CSS bundle at or below 40 KB, the initial payload at or below 10 MB, and the itch ZIP at or below 25 MB. Target 30 FPS and measure it in M6-03. Record an ADR before adding any runtime dependency. |
| Tests | Drive movement with `walkToTile()` and observable outcomes. Use element screenshots for render checks. Keep canvas pixel reads, fixed timing waits, and retries that mask flakes out of browser tests. |
| Review and dependencies | Keep pre-merge follow-up commits to checklist ticks and ADR status lines. Return code, data, and test changes for review. Use D8 to resolve dependency changes from a fresh lockfile with the UTC 14-day cutoff and run `check:deps`. |

[Master plan](master-plan.md) · [D8](adr/ADR-009-ci.md) · [Shared UI decision](adr/ADR-029-design-system.md)
