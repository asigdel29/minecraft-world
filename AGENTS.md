<!-- Continuation guide for a fresh maintainer context. -->
# Agent handoff

Read this file before changing the repository.
Then read `docs/ARCHITECTURE.md`, `docs/SECURITY.md` and `docs/LOAD.md`.
Use the repository checks as ground truth. Do not trust stale summaries.

## Current state

The working replacement is a creative voxel park.
It contains the gallery house, seven attractions, wall prints, deep links, chat, avatars and shared SQLite edits.
The baked models, decoders, old cameras, model pipeline, music and game fonts have been removed.
The park was built in a five-branch stack based on `develop` at `400e508`.
Use the complete stack for play and release checks. The table records each branch at its initial review.

| Branch | PR base | Scope | Unit tests passed |
| --- | --- | --- | ---: |
| [`anu/voxel-core` • #143](https://github.com/asigdel29/minecraft-world/pull/143) | `develop` | Seeded world, textures, lighting, mesh streaming and flight preview | 152 |
| [`anu/voxel-player` • #144](https://github.com/asigdel29/minecraft-world/pull/144) | `anu/voxel-core` | Player, solo editing, input, inventory and menus | 165 |
| [`anu/voxel-park` • #145](https://github.com/asigdel29/minecraft-world/pull/145) | `anu/voxel-player` | Gallery, attractions, protected prints, navigation and legacy cleanup | 120 |
| [`anu/multiplayer-v2` • #146](https://github.com/asigdel29/minecraft-world/pull/146) | `anu/voxel-park` | Room protocol, presence, persistence and reconciliation | 138 |
| [`anu/voxel-perf-e2e` • #147](https://github.com/asigdel29/minecraft-world/pull/147) | `anu/multiplayer-v2` | Browser and load checks, benchmarks, CI and docs | 138 |

The park branch retires tests tied to deleted models and controllers.
Check [open pull requests](https://github.com/asigdel29/minecraft-world/pulls) for current CI and review status.
Keep the owner in charge of merges. Both `develop` and `main` run release checks.
Only pushes to `main` automatically publish the relay. A manual workflow run also publishes the selected revision.
Keep the live relay on v1 until the frontend and relay can switch to v2 together. See [#151](https://github.com/asigdel29/minecraft-world/issues/151).

## Commands

Use Node.js 20 or later.

```bash
npm ci
npm run lint
npm test
npm run build
npm run bench
```

Use Chromium for the browser gate.

```bash
npx playwright install chromium
npm run e2e
```

The functional browser spec should pass.
The frame spec currently fails because fixed-quality p99 exceeds its target.
Do not weaken the assertion. Optimize the renderer or document a new owner decision.

Run these commands in separate terminals for the relay load gate.

```bash
npm run relay:dev -- --ip 127.0.0.1 --port 8790 --inspector-port 9230 --persist-to .wrangler/load
npm run relay:load
```

Use only loopback hosts with the load script.
The normal development relay uses port 8787.
The Playwright relay uses port 8791 and a new database each run.

## Invariants

- Preserve `preserveDrawingBuffer: true` on the canvas.
- Keep movement at 20 Hz.
- Never store movement, chat or live presence in SQLite.
- Store air as an explicit cell override.
- Keep poster cells and their front cells protected.
- Apply local edits before the next frame.
- Resolve shared edits in relay operation order.
- Preserve later local predictions over earlier acknowledgements.
- Keep protocol v1 and v2 incompatible rather than silently misreading packets.
- Keep PostHog optional and disabled when its public key is absent.
- Do not add commercial game names, logos, fonts, sounds or textures.

## Important files

| Area | Files |
| --- | --- |
| Voxel data | `src/voxel/blocks.js`, `chunk.js`, `world.js`, `worldgen.js` |
| Mesh and light | `src/voxel/mesher.js`, `light.js`, `buildColumn.js` |
| Collision and input | `src/voxel/physics.js`, `src/Experience/controls/` |
| Rendering | `src/Experience/voxel/` |
| Park content | `src/voxel/structures/`, `src/data/floors.js` |
| Menus and HUD | `src/components/Game/` |
| Client network | `src/Experience/stores/roomConnection.js`, `sharedEdits.js`, `multiplayerProtocol.js` |
| Relay | `relay.js`, `wrangler.toml` |
| Browser checks | `e2e/`, `playwright.config.js` |
| Load and benchmark | `scripts/relay-load.mjs`, `scripts/check-bench.mjs`, `src/voxel/park.bench.js` |

## Validation evidence

The local checks below passed on 2026-12-17.

- `npm run lint`
- `npm test` with 138 tests on the complete stack
- `npm run build`
- `npm run bench`
- Chromium production preview, first tour print, open About me, Escape back to the tour
- In-process delivery and SQLite convergence with 10, 25, 50 and 100 clients

[Hosted CI](https://github.com/asigdel29/minecraft-world/actions/runs/50110913674) passed all four functional Chromium journeys and the real WebSocket load gate.
At 100 clients the hosted edit p99 reached 704.38 ms. The load gate verifies convergence and delivery, so it can pass despite high latency.
The last strict frame measurements remain red. See [measurements and verification dates](docs/LOAD.md).
Pull requests run the browser journeys and WebSocket load waves. Repeat device and strict frame checks on the release candidate.

## Remaining work

See [the release checklist](docs/DELIVERY.md) for issue descriptions and completion criteria.

- [#148 · Meet the fixed-quality frame budgets](https://github.com/asigdel29/minecraft-world/issues/148)
- [#149 · Refresh the dependency audit and resolve blocking findings](https://github.com/asigdel29/minecraft-world/issues/149)
- [#150 · Make the Safari quality check repeatable](https://github.com/asigdel29/minecraft-world/issues/150)
- [#151 · Verify the coordinated v2 release and rollback](https://github.com/asigdel29/minecraft-world/issues/151)
- [#152 · Decide how to enforce visitor movement and edit reach](https://github.com/asigdel29/minecraft-world/issues/152)
- [#153 · Establish capacity limits for the public room](https://github.com/asigdel29/minecraft-world/issues/153)
- [#154 · Review the visual direction with the owner](https://github.com/asigdel29/minecraft-world/issues/154)
- [#155 · Replace the sample reading list](https://github.com/asigdel29/minecraft-world/issues/155)

Each PR targets the previous branch. Verify the current head, wait for green CI, request one review and address every thread.
A passing CI benchmark does not clear the separate browser frame gate.

## Mobile checks

Use the production preview for device measurements.
For Android, forward the two local ports.

```bash
adb reverse tcp:4180 tcp:4180
adb reverse tcp:8787 tcp:8787
```

Safari cannot expose the native selector tree used by the local device replay runner.
The saved Safari quality path is diagnostic only.
Do not present it as a portable regression gate.

## Security boundaries

The relay is anonymous and public by design.
It validates bounds, packet shape, text length, block IDs, protected cells and per-socket rates.
It is not an authoritative physics server.
The reset endpoint is disabled unless `ADMIN_TOKEN` exists.
Never commit `.env`, `.dev.vars` or `.wrangler` state.

## Continuation procedure

1. Run `git status -sb` and `gh pr list --state open`.
2. Read open issues before choosing work.
3. Reproduce the target problem with the narrowest test.
4. Add or adjust regression coverage before the fix.
5. Run focused tests, then the full gate.
6. Keep `docs/LOAD.md` measurements current after performance work.
7. Update this file when architecture, commands or known risks change.
8. Never merge or approve pull requests. Leave that decision to the owner.
