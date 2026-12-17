<!-- Sources and output rules for art, fonts and audio. -->
# Assets

## Current output

| Asset | Source | Rights or license |
| --- | --- | --- |
| Block textures | `src/voxel/textures.js` and `palette.js` | Original procedural artwork |
| House and attractions | `src/voxel/structures/` | Original voxel geometry |
| Character | `src/Experience/voxel/Avatar.jsx` | Original geometry and procedural skin |
| Music and effects | `src/utils/audioSystem.js` | Original oscillator score and material sounds |
| Wordmark and icons | `src/components/Game/` | Original SVG artwork |
| Site icons and preview | `public/media/favicon/heart*`, `public/media/og/park.webp` | Current site artwork |
| Titan One | `@fontsource/titan-one` | SIL Open Font License 1.1 |
| DM Sans | `@fontsource-variable/dm-sans` | SIL Open Font License 1.1 |
| Portfolio prints | `public/images/*.webp` | Existing portfolio content retained from the base |

The build emits both font licenses under `dist/fonts/`.
The portfolio images include existing project screenshots and profile illustrations.
This change does not establish new rights for third-party content visible within those images.

## Build boundaries

The retired model pipeline, decoder libraries, cubemap, prerecorded audio and game fonts have been removed.
The production build publishes only the explicitly listed portfolio prints, current site media and font licenses from `vite.config.js`.
Imports supply the procedural renderer and the two open-licensed fonts.
The original template's MIT license remains in `LICENSE.md`.
The review captures in `docs/design/` are outside the public asset list.

## Verification

Run `npm run build`.
Inspect `dist/` for `.glb`, `.gltf`, `.mp3`, `.ogg`, decoder directories and legacy fonts.
None should exist in that output.
Use the production preview for asset checks. The development server exposes the entire `public/` directory.
