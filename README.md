<!-- Project overview, controls and local verification. -->
# anu's world

A creative voxel park and interactive portfolio. Explore the three-storey gallery, read the wall prints, and visit seven attractions.
Build with 59 original blocks. Other visitors see the same edits, characters and chat.
The house is editable. The wall prints and their front cells are protected.

The park contains Agent Arcade, The Factory, Fortune, Idea Graveyard, Hardware Workshop, Launches and The Library.
The attraction pages retain their links, including `/arcade`.

## Controls

| Action | Desktop | Touch |
| --- | --- | --- |
| Move | WASD or arrow keys | Left stick |
| Look | Mouse with pointer lock; drag if lock is unavailable | Drag the scene |
| Jump | Space | Up button |
| Toggle creative flight | Double-tap Space | Wing button |
| Rise or descend in flight | Space or Shift | Up or down button |
| Sprint | Ctrl or double-tap W | Outer edge of the stick |
| Sneak | Shift | Down button |
| Break a block | Left click | Hold the scene |
| Place a block or read a print | Right click | Tap the scene; Use opens a targeted print |
| Pick a block | Middle click | Select it in the inventory |
| Select a slot | 1–9 or mouse wheel | Tap the hotbar |
| Inventory | E | Backpack button |
| Change camera | F5 | Camera button |
| Chat | T | Chat button |
| Player list | Hold Tab | — |
| Hide HUD | F1 | — |
| Frame stats | F3 or Options | Options |
| Pause | Escape | Pause button |

Chat also accepts local commands: `/spawn`, `/tp x y z`, `/time set day`, `/time set night`, and `/help`.
The title has character, sound, share, tour and options controls.
Audio starts only after a gesture. Portrait and landscape layouts are supported.

## Local development

Use Node.js 20 or later.

```bash
npm ci
npm run relay:dev
```

Create `.env` from `.env.example`. Set `VITE_MULTIPLAYER_HOST=localhost:8787`.
Start the client in another terminal:

```bash
npm run dev
```

Leave `VITE_MULTIPLAYER_HOST` empty for solo play. Solo edits last for the current visit.
Connected edits persist in the local relay's SQLite database.
Local state under `.wrangler/` does not affect the public park.

## Verification

```bash
npm run lint
npm test
npm run build
npm run bench
npx playwright install chromium
npm run e2e
```

Pull requests run the four functional Chromium journeys and a separate relay load test.
Run the full suite on a high-refresh display for the two additional frame measurements.
The browser tests create a separate relay and a new local database for each run.
They test pixels, movement, pointer lock, camera modes, protected prints, navigation, shared edits, reload and visitor departure.
The frame tests retain all intervals over ten seconds with Auto quality off.
They fail if p99 exceeds 8.3 ms on desktop or 16.7 ms in the touch profile.
The last 60 Hz browser run missed both limits. See [measured results](docs/LOAD.md).

Run the isolated relay load check in two terminals:

```bash
npm run relay:dev -- --ip 127.0.0.1 --port 8790 --inspector-port 9230 --persist-to .wrangler/load
```

```bash
npm run relay:load
```

The script accepts loopback hosts only. It checks 10, 25, 50 and 100 clients at 20 Hz.
Each client must receive every pose and edit. Its final block grid must match the SQLite snapshot.

## Configuration

| Variable | Purpose |
| --- | --- |
| `VITE_MULTIPLAYER_HOST` | Relay host without a scheme. Loopback uses `ws`; other hosts use `wss`. |
| `VITE_PUBLIC_POSTHOG_KEY` | Optional public project key. An empty value disables PostHog. |
| `VITE_PUBLIC_POSTHOG_HOST` | PostHog host. Default: `https://us.i.posthog.com`. |
| `ADMIN_TOKEN` | Relay secret for the owner reset endpoint. Never use a `VITE_` prefix. |

The canvas retains `preserveDrawingBuffer: true` for replay capture.
Vercel Analytics and Speed Insights retain their existing integrations.

## Architecture and assets

- [Architecture](docs/ARCHITECTURE.md): voxel storage, meshes, input and synchronization.
- [Security](docs/SECURITY.md): validation, limits, secrets and reset behavior.
- [Assets](docs/ASSETS.md): original textures, audio, fonts and retained portfolio art.
- [Design](docs/design/genzcore.md): palette, type and interaction rules.
- [Measurements](docs/LOAD.md): timing results, load results and test limits.
- [Agent handoff](AGENTS.md): repository state, checks and continuation procedure.

The production build contains procedural voxel geometry, portfolio images and self-hosted fonts.
Deploy only the Vite output. The old model pipeline, decoders, audio and game fonts have been removed.
[View the park and inventory captures](docs/design/genzcore.md#visual-review).

## Release

The frontend is a static Vite build. `vercel.json` supplies headers and attraction route rewrites.
The relay uses `relay.js` and the SQLite Durable Object in `wrangler.toml`.
Pushes to `develop` and `main` run the release checks. Only `main` automatically publishes the relay.
Manual workflow runs also publish the selected revision after checks. Coordinate them with the live frontend.
The v2 client requires the v2 relay. An incompatible relay leaves the client in solo mode.
Verify the relay and frontend together before a public release.

## Credits

The original portfolio template and scene came from Andrew Woan.
The voxel replacement retains the portfolio content and the original [MIT license](LICENSE.md).
