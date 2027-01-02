# The mBot2 Blockly editor

[Empty program](../../screenshots/empty.png) · [Counted loop](../../screenshots/square.png) ·
[Nested conditions](../../screenshots/tablet.png) · [Shared variable and obstacle sensor](../../screenshots/desktop.png) ·
[Button events](../../screenshots/driveButtons.png) · [Joystick](../../screenshots/joystick.png)

| Category | Contents |
| --- | --- |
| [Bewegung](../../screenshots/motion.png) | Motors and driving |
| [Aussehen](../../screenshots/looks.png) | Console, display and LEDs |
| [Ereignisse](../../screenshots/events.png) | Start, buttons and joystick |
| [Steuerung](../../screenshots/control.png) | Wait, loops and branches |
| [Sensoren](../../screenshots/sensing.png) | Inputs, readings, resets and simulated time |
| [Operatoren](../../screenshots/operators.png) | Numbers, arithmetic, logic and text |
| Display | Labels, rotation, brightness and the CyberPi console |
| Zeichnen | RGB, LEDs, pixels, shapes and rendering |
| Zeichenstift | Turtle movement, direction, colour and pen width |
| Diagramme | Line charts, bar charts and tables |
| [Variablen](../../screenshots/variables.png) | Create, read, assign and change a variable |

## Implementation

- [renderer.ts](renderer.ts) registers `mbot` once through the Blockly renderer
  registry. Zelos supplies the curved event hat, notches, statement corners,
  nested control cavities, drawer and SVG paths. The constant provider chooses
  hexagons for Boolean checks and pills for other values, including generic
  variables. Shape selection leaves connection checks intact. The provider also
  sets dropdown padding, corner radius and selection and replacement glow sizes.
- Render information gives actual and shadow literals the same compact row
  height. It excludes text quote icons from measurement and painting. The
  editable field and serialized string remain unchanged. The palette labels
  the empty string so it can be identified before dragging it.
- [theme.ts](theme.ts) defines the primary, secondary, outline and label colours.
  The renderer resolves styles by type, so the built-in conditional can use
  orange while comparisons use green. Scoped CSS variables carry the same colours
  to dropdowns, labels and category indicators. Both themes use the same local
  font stack at 12 pt (16 CSS px before zoom) and weight 500 for measurement
  and display. Theme changes call `setTheme` on the existing workspace.
- [appearance.css](appearance.css) scopes the sidebar, menus, scrollbar hover,
  drag effects and editing states to this editor. Blockly attaches popup elements
  outside the editor host and gives them the renderer class. Selection uses a
  blue glow. [Active blocks](../../screenshots/concurrent.png) keep their fill
  with a yellow outline and darker edge. [Pause](../../screenshots/blockly-pause.png)
  holds the last locations. A [runtime error](../../screenshots/blockly-error.png)
  switches the outline to red. Updates only change highlight membership for
  affected IDs. No geometry changes, filter construction or extra worker messages
  are needed for tracing.
- [toolbox.ts](toolbox.ts) supplies shadow defaults, headings and Blockly's
  dynamic variable category. Its vertical flyout uses the widest measured item
  to set a scale between 0.65 and 0.85 independently of workspace zoom.
  The [continuous toolbox plugin](https://www.npmjs.com/package/@blockly/continuous-toolbox)
  keeps the palette open. In a 340 px editor pane the sidebar and joystick palette
  alone take almost the entire width. A category opens a temporary overlay here.
  Tap again, drag out a block or start the program to return to the canvas.
  This also preserves native variable refresh and touch scrolling.
- [BlocklyWorkspace.tsx](../BlocklyWorkspace.tsx) arranges only the built-in
  examples in registration order using each rendered stack's bounding rectangle
  and a gap of 32 workspace units. Positioning runs with events disabled to
  protect undo history. Imported files and opt-in local projects retain their
  saved coordinates. The grid is visual only.

## Maintenance and references

[Graphics blocks](../graphics.ts) define their German labels, tooltips, ordered
inputs, palette defaults and Python calls together. The same records populate
the four categories, JSON definitions, allowlist and generator. See the
[display guide](../../python/display/README.md) for hardware assumptions.

For a new block, define its connections and fields in [blocks.ts](../blocks.ts)
and add the type to one category there. This also supplies its named style and
adds it to the allowlist. Add any default shadows to the toolbox. Review the
MicroPython generator and serialization tests separately for new semantics.
Keep colour choices in the palette. When upgrading Blockly, check the protected
render hooks, quote fields, flyout measurements, menu class names and SVG
selection paths against the browser tests. In particular check the mutator,
negative decimals, long German dropdown values and dragging at different scales.

The [German Scratch editor](https://scratch.mit.edu/projects/editor/) was the
visual reference for the palette, typography, connectors, event stacks and
nested blocks. We compared the [Scratch renderer](https://github.com/scratchfoundation/scratch-editor/tree/beba47de02dbcf38568f0dd9540403fa92c81e58/packages/scratch-blocks/src/renderer)
(including constants, render information, drawer, bowler hats and paths)
and [colours](https://github.com/scratchfoundation/scratch-editor/blob/beba47de02dbcf38568f0dd9540403fa92c81e58/packages/scratch-blocks/src/colours.ts)
with the existing [Blockly renderer API](https://docs.blockly.com/guides/create-custom-blocks/renderers/overview/).
Ordinary event hats already match well in Zelos. The mBot2 editor retains
Blockly's conditional mutator, German labels, dropdowns and zoom controls,
uses darker text for classroom contrast and offers a [dark theme](../../screenshots/dark.png).
The split workspace uses a larger initial scale and a collapsible palette.

Scratch sources consulted include Apache-2.0 files by Google LLC (2024)
and Massachusetts Institute of Technology (2016). The implementation uses
the requested primary colours and existing Blockly 12.5.1 components. A slightly
lighter purple dropdown and dark label inks keep block and dropdown text
contrast at or above 4.5:1. No Scratch
code, fonts or assets are bundled. Blockly's Apache-2.0 notices remain in
`public/mbot2-blockly-media/` and `public/mbot2-third-party-licenses.txt`.
Retain upstream notices and review licensing before incorporating code or assets.

## Validation

After `npm run build`, start `npm run preview`. With Playwright and its browser
binaries available to Node, run from the project root

```sh
node scripts/mbot2-appearance.cjs
node scripts/mbot2-events.cjs
node scripts/mbot2-blockly-performance.cjs
```

Set `PREVIEW_URL` to override the local Pages base URL. Use
`SCREENSHOTS=images node scripts/mbot2-appearance.cjs chromium` to capture
the gallery. Use a separate directory for each browser. All 18 examples are
measured at 1920 × 1080, 1440 × 900, 1366 × 768,
[1024 × 768](../../screenshots/landscape.png) and
[768 × 1024](../../screenshots/portrait.png). The tests also exercise a narrower
pane, scrolling and theme changes during execution. Chromium adds field editing,
mouse connections, variable management and synthetic touch drag and pinch.
The Vitest snapshots record the original 11 programs and the seven graphics examples.

### Performance sample

Headless Chromium 161 on Linux, Playwright, local production preview,
1440 × 900. Each pair shows timings in milliseconds for stock Zelos at
`56539a4` followed by the mBot renderer. Initial navigation from the catalogue
to the first block took 1542 / 1369 ms.

| Blocks | Import and paint | Theme | Zoom | Ten-step drag | JS heap after GC (MiB) |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 20 | 234 / 131 | 117 / 101 | 82 / 82 | 233 / 234 | 8 / 8 |
| 100 | 177 / 138 | 105 / 99 | 77 / 67 | 235 / 218 | 9 / 9 |
| 300 | 241 / 235 | 100 / 101 | 84 / 83 | 216 / 233 | 10 / 10 |

The synthetic projects include three loops with concurrent waiting blocks,
nested arithmetic and detached statements. Each run also sends a wheel event.
The simulation advanced about one second per second in both builds.
These single samples include Playwright input and frame waits. They can reveal
large slowdowns but cannot establish small speed differences. Heap figures
exclude GPU and worker memory. Recheck on classroom thin clients and physical
iPads, particularly touch editing, rotation, long labels and sustained dragging
in Safari and the embedded WKWebView.
