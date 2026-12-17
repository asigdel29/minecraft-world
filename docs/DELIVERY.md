# Park release checklist

Start with the [branch order and local results](../AGENTS.md#current-state).
Check [the issue tracker](https://github.com/asigdel29/minecraft-world/issues) before opening a follow-up.
Use the matching ticket for updates and evidence. The items below describe work that still needs verification or an owner decision.

## Meet the fixed-quality frame budgets

[Track issue #148](https://github.com/asigdel29/minecraft-world/issues/148)

The last Chromium run measured 16.8 ms p99 on both profiles. Desktop requires 8.3 ms at eight columns and touch requires 16.7 ms at four.
The previous desktop display presented at about 60 Hz. A display with sufficient refresh headroom is necessary to distinguish a renderer bottleneck from a presentation limit.

Run `npx playwright test e2e/frames.spec.js` with a high-refresh presentation path and repeat on a touch device.
Keep Auto quality off, preserve the draw buffer and retain all intervals. Attach both ten-second traces with renderer, refresh rate, resolution, p50, p95 and p99.
Profile rendering and uploads if the thresholds still fail. Keep the assertions intact pending a recorded owner decision.

## Refresh the dependency audit and resolve blocking findings

[Track issue #149](https://github.com/asigdel29/minecraft-world/issues/149)

The 2026-12-17 [CI install](https://github.com/asigdel29/minecraft-world/actions/runs/50110913674/job/154507319440) confirmed 1 low, 16 moderate, 16 high and 4 critical findings after dependency cleanup.
The runner also warned that the checkout and setup-node actions target a deprecated Node runtime.

Run `npm ci`, `npm audit --json` and `npm audit --omit=dev --json` against the final lockfile.
Separate production exposure from development tooling. Review upgrades individually, rerun the complete gate and record the remaining advisories and disposition.

## Make the Safari quality check repeatable

[Track issue #150](https://github.com/asigdel29/minecraft-world/issues/150)

The saved iOS replay reached play but missed the fixed-quality text. Safari did not expose reliable native selectors for that path.
Use the production preview on port 4180. Verify the selected distance, Auto quality state, pixel ratio and a complete ten-second sample on two consecutive runs.
Report the simulator and browser versions. Keep real-device frame measurements separate from emulation.

## Verify the coordinated v2 release and rollback

[Track issue #151](https://github.com/asigdel29/minecraft-world/issues/151)

The frontend and relay deploy separately. Mixing v1 and v2 leaves shared editing unavailable.
Pushes to `develop` validate the build and skip publishing the relay. Pushes to `main` and manual runs of the deploy workflow publish after checks.
Keep the live relay on v1 until the coordinated switch. Use a separate relay for v2 preview testing.
Test the final frontend and relay together in an isolated environment, including all four functional browser cases, the real WebSocket load waves and two desktop visitors alongside iOS and Android.
Verify shared placement, breaking, motion, print protection, reconnect, saved air, presence cleanup and an authorized reset on disposable data.
Record the build IDs and rehearse rollback before the owner schedules a release. Never reset the public room for a test.

## Decide how to enforce visitor movement and edit reach

[Track issue #152](https://github.com/asigdel29/minecraft-world/issues/152)

The relay checks positions against world bounds and rejects protected cells and known player overlaps.
It trusts client movement and does not simulate collision, speed or reach.
Decide which rules the public creative park needs. If enforcement changes, cover teleports, flight, stale poses and edit rejection without delaying local prediction.

## Establish capacity limits for the public room

[Track issue #153](https://github.com/asigdel29/minecraft-world/issues/153)

The 100-client edit p99 was 704.38 ms on the hosted runner and 32.68 ms on the laptop. Both delivered every update. Neither measurement establishes production capacity. Per-socket limits leave aggregate traffic unbounded and pose delivery grows quadratically.
Measure room CPU, memory, egress and delivery at representative latencies in an isolated environment.
Record a supported occupancy, handling for excess connections and an operational alert threshold before increasing traffic.

## Review the visual direction with the owner

[Track issue #154](https://github.com/asigdel29/minecraft-world/issues/154)

The working palette uses bubblegum brick, lilac turf and chrome. The title, inventory and arcade captures are in `docs/design/genzcore.md`.
The external three-direction moodboard and reference extractions have no recorded approval.
Compare the captures with the selected direction and record the decision before spending design credits or publishing a reference board.

## Replace the sample reading list

[Track issue #155](https://github.com/asigdel29/minecraft-world/issues/155)

The gallery bookshelf and Library page share the sample content in `src/data/books.js`.
Collect the owner's book titles, authors, links and one-line notes. Replace the sample entries, check both surfaces and clear the corresponding content reminders.
