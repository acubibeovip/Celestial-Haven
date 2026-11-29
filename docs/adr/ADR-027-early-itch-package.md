# ADR-027 Early itch.io package

Status: Accepted (2026-11-29, reviewed in PR #26)

- D71. `npm run package:itch` builds the game and writes `release/celestial-haven-<version>-<shortsha>.zip`. Entries use sorted relative paths, fixed ZIP timestamps, UTF-8, and Node's built-in Deflate and CRC-32. The archive has `index.html` at its root and skips source maps, `.gitkeep`, and private and development directories. No ZIP dependency or system ZIP binary is required.
- D72. Packaging requires a root `index.html`, relative asset references, and HTML and CSS free of HTTP(S) URLs. The compressed ZIP is limited to 25,000,000 bytes. The raw initial payload counts the root HTML and all JS and CSS conservatively and is limited to 10,000,000 bytes. The command reports every entry, the totals, and the SHA-256.
- D73. Vite defines the production title label from the package version and the first seven characters of the checked-out commit's SHA. A non-empty `git status --porcelain` adds `-dirty` to the production label and ZIP filename. The development title label is `dev`. Rebuild a clean checkout with the pinned Node version to reproduce an archive for a commit.
- D74. GitHub Actions runs the packaging checks on pull requests and on pushes to `main`. After Project gates pass, pushes to `main` upload the `itch-package` artifact for 30 days using the pinned actions in [ADR-009](ADR-009-ci.md). The owner can use the ZIP for a restricted or draft itch.io test. This workflow has no deployment step.
