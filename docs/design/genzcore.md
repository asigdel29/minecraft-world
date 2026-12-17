<!-- Visual and interaction rules for the creative park. -->
# Park design

The park combines pastel blocks, bright lamps, dark outlines and rounded paper panels.
The world remains a grid. The interface uses rounded shapes to keep controls distinct from construction blocks.

## Palette

`src/voxel/palette.js` defines the world colors.
`src/styles/tokens.scss` defines the interface colors, borders and spacing.

- Bubblegum brick and jam brick mark the house.
- Lilac turf and mint lawn divide the garden.
- Chrome, gold and neon blocks mark attraction details.
- Cream surfaces support dark text.
- Lime marks primary actions and selected controls.

## Type and artwork

Titan One supplies display text. DM Sans supplies interface and body text.
Both fonts are self-hosted and use the SIL Open Font License.
The heart wordmark, procedural tiles, character and synthesized audio use original artwork.
The interface does not use a commercial game logo or font.

## World layout

The three-storey house contains the original gallery topics and the guestbook.
The seven attraction origins come from one manifest.
Prints attach to wall cells with a small face offset.
The interaction ray and visual artwork share the same anchor and outward normal.
Only the print cells and their front cells are protected.

## Interaction

The title offers Play and Take a tour.
Play starts immediately as a guest. Character changes are optional.
The crosshair stays clear of the hotbar and touch controls.
A target prompt replaces the general hint when a print is in reach.

Inventory groups blocks by Garden, Build, Glow and Candy.
Each slot shows a procedural icon.
Options use labeled native inputs. Dialogs contain keyboard focus.
Reduced-motion preferences disable camera drift and movement bob.

## Mobile

Touch controls separate movement from camera input.
The wing button toggles creative flight. The camera button cycles all three views.
Wide signs use a larger portrait field of view.
The landscape advisory can be dismissed and does not block the scene.

## Performance

Auto quality is on by default.
Fixed-quality checks must turn it off and retain the selected distance throughout the sample.
Read [the measurement report](../LOAD.md) before treating a visual capture as performance evidence.
