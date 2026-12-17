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

## Visual review

The working direction combines berry masonry, lilac turf and chrome. These Chromium captures show how the same choices work in the scene and in the controls.
The reference for this review is the implemented palette and type system. A separate external moodboard has yet to be approved.

| Surface | Palette and type | Production preview |
| --- | --- | --- |
| Title | Bubblegum `#ff8da9`, mint `#6ce6c2` and a lime Play button. The outlined title sits beside the roof heart. | [![Title and three-storey gallery](captures/title.png)](captures/title.png) |
| Arcade | Cream `#fff1cf` and night `#302044` hold the sign text above the hotbar. The prompt identifies the print in reach. | [![Arcade print, crosshair and nine-slot hotbar](captures/arcade.png)](captures/arcade.png) |
| Inventory | Titan One headings, DM Sans labels, butter `#ffe468` header and lime selection. The icons use the world tile pixels. | [![Inventory filtered by the search field](captures/inventory.png)](captures/inventory.png) |

The title capture shows the refreshed build. The arcade and inventory captures came from the earlier running preview on the same day.
The debug overlay in the arcade capture is a visual reference. See [the frame report](../LOAD.md#browser-frames) for controlled measurements.
