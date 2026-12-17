<!-- Runtime structure and data ownership for the voxel park. -->
# Architecture

The frontend uses React, Vite, Three.js and React Three Fiber.
One canvas remains mounted across menus and attraction pages.
DOM overlays own text, focus, inventory, options and chat.
The separate Cloudflare relay owns shared edits and live presence.

## World

`src/voxel/blocks.js` defines stable byte IDs, face layers, shape, collision, transparency and light emission.
There are 63 IDs, including air and three extra stair rotations. The inventory shows 59 blocks.
Append IDs when the palette grows. A reordered ID changes the meaning of saved edits.

`chunk.js` stores 16 × 16 × 128 columns as two `Uint8Array` buffers.
Each column has eight 16³ section views. Light bytes contain sky and block levels in separate four-bit channels.
`world.js` owns resident columns and caches the last column lookup.
The horizontal border spans -512 through 511. The vertical range spans 0 through 127.

`worldgen.js` uses seed 2905 and `ImprovedNoise` for repeatable hills, beach, sea and trees.
The park plateau stays at height 48 within `PARK_BOUNDS`.
`structures/park.js` stamps the house and all seven attractions.
The attraction manifest supplies their origins and routes. `data/floors.js` supplies the gallery content.

## Meshes and light

`buildColumn.js` generates a column with a one-column halo, then overlays edits and calculates light.
The bounded base cache never owns mutable edit data.
`light.js` propagates sky and lamp light across the halo.
`mesher.js` removes hidden faces and merges faces with compatible material, light and ambient occlusion.
Cube, slab, stair and crossed-plant shapes share opaque, cutout and blended passes.

`Experience/voxel/stream.js` schedules nearby columns first across up to four background threads.
Revision checks reject obsolete results after edits, movement or unload.
An upload budget limits new geometry per frame.
A local edit changes collision and the affected section mesh before the next draw.
Background jobs then refresh the light halo.

Procedural 16 × 16 tiles use a texture array. Array layers prevent adjacent tile bleed.
Print textures use retained portfolio images and font glyphs.
Print positions derive from the same cells and face normals as their interaction rays.
The canvas retains its draw buffer for PostHog capture.

## Player and menus

`Player.jsx` processes input, 60 Hz collision sweeps, camera position and edit actions before the draw.
The position interpolates between physics ticks. Mouse deltas affect camera angles in the current frame.
Creative flight, walking, sprint, sneak, jump and stair steps share the same collision grid.
The camera supports first person, behind and front views.

Keyboard and touch write to `inputState.js`.
`commands` carries discrete actions such as teleport, flight and block use.
`gameStore.js` stores menu and preference state.
Pointer lock falls back to drag look when the browser declines it.
Native dialogs contain focus for inventory, options and print content.

`frameMetrics.js` samples frame intervals outside React and publishes the HUD once per second.
Auto quality reduces distance before pixel density after sustained slow frames.
Disabling Auto quality restores the selected distance and default pixel density.
Ten-second samples reset after a quality change, pause or hidden tab.

## Shared edits

`relay.js` hosts the v2 `world` room.
Movement uses binary packets at 20 Hz. Presence, profile changes and chat use bounded JSON.
Rooms with at least 32 sockets group poses for at most eight milliseconds or 128 samples.
Edits do not wait for pose batches.

SQLite stores one current override per cell and a global operation number.
Air is an explicit override. Presence and chat are not database rows.
Socket attachments preserve profile and edit sequence through room hibernation.
Old socket sequences cannot overwrite a later edit.
An owner reset advances an epoch; snapshots ignore earlier rows.

`sharedEdits.js` owns confirmed overrides, snapshot revisions and local predictions.
A local edit appears immediately. A rejection or three-second timeout restores the latest confirmed value.
Later predictions on the same cell survive earlier acknowledgements.
Reconnect requests current snapshots rather than replaying disconnected edits.
All clients resolve confirmed edits by the relay's operation order.

`roomConnection.js` owns one socket and the remote pose buffers.
Remote characters draw 100 ms behind the estimated relay clock.
Extrapolation stops after at most 100 ms. Teleports reset the buffer.
React receives roster changes. The frame loop reads pose samples directly.
The relay validates positions but does not simulate authoritative movement or correct client velocity.

## Content and routes

The attraction manifest and page registry preserve seven routes.
`App.jsx` resolves direct links and browser history into the same print viewpoints.
Right-click or touch Use opens the page or gallery modal.
Escape consumes the close action before gameplay can open Pause.
The tour visits all 16 prints. The top-floor guestbook shows the live activity log.

## Build and release boundaries

Vite separates Three.js and React Three Fiber into stable vendor chunks.
`copyPublicDir: false` and an explicit asset list exclude the old models, decoders, music and game fonts.
The project no longer includes the baked scene, its asset pipeline or the orbit and balloon camera rigs.
Font licenses accompany the output.

The frontend and relay deploy separately. Protocol v1 and v2 are incompatible.
The SQLite tables are additive to the previous presence-only room.
Rollback to the previous relay leaves the edit tables intact but disables shared edits.
The source seed and block IDs are part of the saved-world contract.

See [security rules](SECURITY.md), [asset sources](ASSETS.md), and [measurement limits](LOAD.md).
