<!-- Measured timing and load results for the voxel park. -->
# Measurements

The local browser, device and WebSocket measurements are from 2026-12-16 on one Apple Silicon laptop.
The local browser used ANGLE Metal on Chromium. The relay ran locally through `wrangler dev`.
The CPU benchmarks, in-process verification and hosted CI run are from 2026-12-17.
Loopback results do not include public network latency or Cloudflare scheduling.
Each result is one run. Do not treat it as a confidence interval or a production guarantee.

## Hot paths

Run `npm run bench` with `src/voxel/park.bench.js` and `scripts/check-bench.mjs`.
The gate fails above three times each target. All operations passed.

| Operation | Target | Measured mean | Gate limit | Result |
| --- | ---: | ---: | ---: | --- |
| `getBlock` batch element | 50 ns | 10.9 ns | 150 ns | Pass |
| `setBlock` batch element | 100 ns | 16.7 ns | 300 ns | Pass |
| Raycast step | 50 ns | 19.9 ns | 150 ns | Pass |
| Player physics tick | 1,000 ns | 473.1 ns | 3,000 ns | Pass |
| Mesh one 16³ section | 1,000,000 ns | 381,123.3 ns | 3,000,000 ns | Pass |

## Browser frames

Run `npx playwright test e2e/frames.spec.js`.
The test disables Auto quality, keeps the selected distance, samples ten seconds and retains every interval.
The strict assertions fail at the current measurements.

| Profile | Fixed quality | Frames | p50 | p95 | p99 | Target | Difference |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Desktop | 8 columns, 1.00× | 601 | 16.7 ms | 16.7 ms | 16.8 ms | 8.3 ms | +8.5 ms |
| Touch | 4 columns, 1.50× | 601 | 16.7 ms | 16.8 ms | 16.8 ms | 16.7 ms | +0.1 ms |

The test environment capped presentation near 60 Hz.
The desktop target requires a 120 Hz presentation path.
Safari on the iPhone 17 Pro simulator showed 600 frames in ten seconds, p99 17.0 ms, at 4 columns and 1.50×.
This also exceeds the 16.7 ms touch target by 0.3 ms.

## Functional browser checks

Run `npx playwright test e2e/park.spec.js`.
All four functional checks passed in the production preview:

- retained canvas, walking, same-frame mouse look and camera cycling;
- protected print break resistance and painted-side opening;
- `/arcade` deep link, Escape, sign and browser history;
- two visitors, shared edits, chat, SQLite reload and stale-presence removal.

The last full browser run failed both frame assertions. Keep the thresholds and all intervals intact.
On 2026-12-17 the production preview passed a separate Chromium check of the first tour stop, the About me dialog and Escape back to that stop.
[GitHub Actions run 50110913674](https://github.com/asigdel29/minecraft-world/actions/runs/50110913674) passed all four functional journeys in Chromium against a fresh local relay.
The hosted job excludes the two display-dependent measurements. Run the full frame suite separately on suitable hardware.

## Relay load

Run `npm run relay:load` against an isolated loopback relay.
Each visitor sent movement at 20 Hz for fifteen seconds and edits at two per second.
The harness required every remote pose, every edit confirmation and final SQLite agreement.
All four waves converged with 100% delivery.

| Clients | Movement p50 / p95 / p99 | Edit p50 / p95 / p99 | Delivery |
| ---: | --- | --- | --- |
| 10 | 1.39 / 2.63 / 2.98 ms | 1.78 / 3.11 / 3.30 ms | 100% |
| 25 | 6.11 / 9.35 / 11.04 ms | 7.62 / 10.22 / 11.73 ms | 100% |
| 50 | 9.97 / 12.96 / 14.43 ms | 3.26 / 6.03 / 7.87 ms | 100% |
| 100 | 13.10 / 28.44 / 39.10 ms | 8.76 / 22.60 / 32.68 ms | 100% |

Movement fan-out is quadratic before grouping.
The relay groups poses only in rooms with at least 32 sockets, for at most eight milliseconds or 128 samples.
Edits bypass that queue. This explains the lower edit latency at 50 and 100 clients.

### Hosted WebSocket verification

[The Ubuntu integration job](https://github.com/asigdel29/minecraft-world/actions/runs/50110913674/job/154507318663) ran the same four waves against Wrangler on loopback.
All clients sustained 20 Hz and converged with their SQLite snapshot. The table shows sender-to-recipient delivery, excluding rendering time.

| Clients | Movement p50 / p95 / p99 | Edit p50 / p95 / p99 | Delivery |
| ---: | --- | --- | --- |
| 10 | 1.51 / 125.98 / 240.20 ms | 2.50 / 160.33 / 290.14 ms | 100% |
| 25 | 4.90 / 10.26 / 30.90 ms | 6.76 / 12.89 / 79.79 ms | 100% |
| 50 | 9.34 / 70.50 / 245.22 ms | 4.33 / 56.69 / 214.24 ms | 100% |
| 100 | 20.24 / 444.36 / 710.31 ms | 15.69 / 433.55 / 704.38 ms | 100% |

At 100 clients the hosted p99 edit time exceeded the laptop result by 671.70 ms. Delivery checks measure completeness and ordering. They do not enforce a latency ceiling.
[Issue #153](https://github.com/asigdel29/minecraft-world/issues/153) tracks repeat measurements and capacity limits.

### Supplemental in-process check

On 2026-12-17, the local WebSocket connection was blocked. The same load harness ran through an in-memory transport with the real room message handlers, binary protocol, client reconciliation and Node SQLite.
Every wave ran for 15 seconds at 20 Hz with two edits per second per client.
The harness verified every recipient's message counts, final collision grid, outstanding predictions and SQLite snapshot.

| Clients | Remote poses | Edit confirmations | Converged |
| ---: | ---: | ---: | --- |
| 10 | 27,000 | 3,000 | Yes |
| 25 | 180,000 | 18,750 | Yes |
| 50 | 735,000 | 75,000 | Yes |
| 100 | 2,970,000 | 300,000 | Yes |

These counts cover message processing only. The transport bypassed HTTP upgrade, WebSocket delivery and the Workers runtime.
Use the loopback gate above for latency and runtime checks.

## Device checks

Safari on the iOS simulator completed the arcade round trip twice.
It also placed and broke a neon lamp while a separate client received both edits.
Chrome on the Android emulator completed the arcade round trip twice.
It placed and removed a brick; the relay emitted operations 7 and 8 for the same cell.

The saved Safari quality path uses accessibility text and fixed portrait points.
Safari does not expose the native selector tree used by the replay runner.
One replay passed the opening checks and then missed the fixed-quality text after entering play.
Treat that artifact as diagnostic coverage, not a portable regression gate.

## Remaining risks

- The browser frame targets are unmet. Track all open work in [the handoff](../AGENTS.md#remaining-work).
- The relay trusts client movement inside bounds and does not enforce reach or speed.
- Per-socket limits do not stop one visitor from opening many sockets.
- Room fan-out still grows quadratically before grouping.
- The public release must deploy the v2 relay and client together.
