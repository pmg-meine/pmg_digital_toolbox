# mBot2 simulation

The model adapts the differential-drive conventions, provisional dimensions and four probe geometry from [mbot2-sim](https://github.com/pedro-bonifacio/mbot2-sim), commit b26aa4aa05466c040d567ccc2131d43522009f26, by Pedro Bonifácio (MIT; see UPSTREAM-LICENSE). The original application's UI, Blockly integration and assets are not included. The declarative environments are independent of serialization and inspired by its level format.

Coordinates are centimetres, +x right, +y down, heading clockwise from +x; speeds are forward-positive RPM on both wheels, angles are degrees at the API boundary. Physical parameters, ideal sensors and motors are provisional and have not been verified on hardware. The MicroPython adapter accounts for mirrored motor orientation. Simulation state is transient; optional Blockly program storage is described below.


## Creating an environment with Inkscape

Each directory under `environments/` contains exactly two required source files:

- `environment.json` describes the world, physical obstacles and mission.
- `ground.svg` is the authoritative visual and sensor-visible floor.

1. Copy an existing directory and give it a new directory name and unique JSON id.
2. In Inkscape, set the document page to the environment size (for example 200 × 150 cm). In Document Properties, set the viewBox to `0 0 200 150`. The document dimensions can use cm, mm, in, px, pt or pc, provided their ratio matches the world dimensions. One viewBox unit is one simulated centimetre.
3. Draw on the page using fills, strokes, rectangles, ellipses, polygons, Bézier paths, groups and transforms. Save as Inkscape SVG. Use a white background or leave transparent areas, which are treated as white. Inkscape metadata and namespaces are supported. Convert any text to paths. Use local vector shapes and internal references; external URLs, scripts, fonts and embedded images are unsupported.
4. Edit `environment.json`. Its version must be 2, heading is in radians, positive X right and positive Y down. The robot's spawn is its centre; heading 0 points right. Coordinates and dimensions are in centimetres.
5. Start `npm run dev` or rebuild. The directory is discovered automatically, and the scenario appears in the selector. Editing the SVG or JSON refreshes the development page. A validation error identifies the directory and invalid field.

### Annotated example

The following is valid JSON for a simple target mission. The annotations below explain the fields.

```json
{
  "version": 2,
  "id": "drive-to-target",
  "title": "Fahre zum Ziel",
  "width": 200,
  "height": 150,
  "groundTexture": "ground.svg",
  "pixelsPerCm": 8,
  "spawn": { "x": 30, "y": 75, "heading": 0 },
  "obstacles": [{ "x": 130, "y": 45, "width": 10, "height": 60 }],
  "zones": { "target": { "x": 100, "y": 60, "width": 20, "height": 30 } },
  "goals": [{ "type": "stop", "zone": "target" }, { "type": "noCollision" }],
  "timeLimit": 30
}
```

- `id` must be unique, using lowercase letters, digits and hyphens.
- `width` and `height` define the arena's physical dimensions and SVG viewBox.
- `pixelsPerCm` is optional and defaults to 8. The raster uses rounded pixel dimensions and is limited to 16 million pixels per environment.
- `obstacles` are collision rectangles within the arena. Only these and the arena boundary block movement or reflect ultrasonic rays.
- `zones` are named rectangular mission regions. Draw their coloured markers in the SVG if the ground sensors should see them.
- `goals` can require reaching a zone (`reach`), stopping in it (`stop`), or avoiding collisions (`noCollision`). A reach goal remembers that its zone was visited until reset. `timeLimit` is optional and measured in simulated seconds.

A matching ground file could be:

```svg
<svg xmlns="http://www.w3.org/2000/svg"
     width="200cm" height="150cm" viewBox="0 0 200 150">
  <!-- White floor and an editable green target marking. -->
  <rect width="200" height="150" fill="white"/>
  <rect x="100" y="60" width="20" height="30" fill="#00b400"/>
  <!-- A curved black marking is visible to the RGB sensors. -->
  <path d="M30 75 H70 Q85 75 90 60" fill="none"
        stroke="black" stroke-width="2" stroke-linecap="round"/>
</svg>
```

### Asset pipeline and sensor sampling

The Vite plugin discovers all environment directories, validates metadata and SVG alignment, and rasterizes the ground with resvg at build time (or on dev-server module load). The original SVG is delivered as a same-origin Vite asset using the deployment base path. The generated PNG is embedded as compact base64 in the lazy simulator module and decoded with fast-png into RGBA pixels once at module load. It is also available as a PNG data URL for 3D rendering. The development server watches the source files and regenerates assets on edits. No generated files need to be committed.

The engine receives a `GroundTexture` with a world-coordinate sampling method. Node callers can use `loadEnvironmentAssets` and `decodeGroundTexture` directly or import the Vite environment module in Vitest. No browser APIs are needed for simulation or PNG decoding.

For each sensor, its physical position is transformed by the robot heading. Pixel coordinates are calculated using floor(x / worldWidth × pixelWidth) and floor(y / worldHeight × pixelHeight). Coordinates outside the half-open ground bounds return white. Transparent and partially transparent pixels are composited onto white. Antialiased edges use the actual sampled RGB without snapping to a palette. Brightness is the rounded arithmetic mean of RGB. Black/line detection requires all channels ≤ 100; white requires all channels ≥ 200. Red, green and blue require the corresponding channel ≥ 100 and at least 45 above both others. Other colours are classified as unknown. Grid, mission outlines, obstacles, robot and debug overlays are separate SVG layers.

### Troubleshooting

- If the artwork looks offset, check that the viewBox starts at 0,0 and its dimensions equal the JSON world. Resize the artwork with the page in Inkscape if necessary.
- If the build reports an aspect-ratio error, check the page dimensions in Document Properties.
- If colours differ near an edge, increase the texture resolution or use a wider solid marking. Thin lines can fall between probes.
- If a drawn wall is not solid, add its physical rectangle to the metadata.
- If an environment is absent, check the directory structure, unique id, valid JSON and the dev-server error output.

The examples remain idealized. Rasterization uses `@resvg/resvg-js` (MPL-2.0) and `@xmldom/xmldom` (MIT) at build time; `fast-png` (MIT) decodes the derived PNG locally. The bundled decoder and its MIT dependencies are credited in `public/mbot2-third-party-licenses.txt`. No runtime fonts or external resources are fetched, and simulation data remains in memory.

## Optional 3D visualization

The 2D SVG view is the default. The 3D view is loaded on demand and consumes the
same environment, trajectory and snapshots. Changing views does not alter the
simulation runtime or controller. The camera can orbit, pan and zoom using
mouse or touch; overview, overhead and robot-following presets are available.
WebGL initialization failure offers a return to the SVG view.

Three.js uses centimetres: simulation (x, y) maps to (x, elevation, y), and
clockwise simulation headings map to negative Y-axis rotations. The ground
plane uses the generated PNG, with its top row mapped to world y=0 and alpha
composited onto white as in sensor sampling. Optional obstacle `heightCm`
must be positive and defaults to 15 cm. It affects visualization only.
The perimeter outline represents the physical arena boundary.

The procedural robot uses model length, width, wheel diameter, track width
and sensor offsets. Visual dimensions such as the 2 cm chassis height,
1.6 cm clearance, 2 cm CyberPi height and motor housings are provisional.
Wheel rotation comes from the encoders. Overlays use snapshot rays and
ground sensor positions. Mission zone outlines can be toggled in either view. The 3D renderer limits device pixel ratio to 2,
uses local assets, and releases its scene resources on unmount.

## Blockly programming

The simulator opens in **Blockly**. The **Steuerung** menu also offers [MicroPython](python/README.md) and three
built-in demos. A new workspace starts with one removable start block.
The [Ereignisse toolbox](screenshots/events.png) also offers button and joystick
entries. Only stacks attached to an event run. Drafts with no events can be
saved and reloaded. Execution requires at least one entry. The editor and interpreter
are lazy-loaded. The workspace survives changes of scenario and visualization.
Changing control mode or resetting the environment cancels execution.
The editor is locked while running or paused. A yellow outline marks each active
block. A red outline identifies the source of a runtime error. See the
[Blockly renderer guide and screenshot gallery](blockly/appearance/README.md)
for the category palette, example layout, compatibility tests and measurements.

### One program for simulation and hardware

`blockly/blocks.ts` lists the supported types by category.
`blockly/appearance/toolbox.ts` builds the German toolbox. `blockly/pythonGenerator.ts`
uses Blockly’s Python generators and the Makeblock Upload API. It returns
a source string and a separate one-based line map. The workspace caches
this pair by its serialized state, including block IDs. Preview, **Im Editor
öffnen**, **main.py herunterladen**, simulation and [hardware upload](hardware/README.md)
use the same text. Editing the copy in the text editor leaves the blocks intact.
To add a block, register its inputs, toolbox entry and MicroPython mapping,
check the [firmware coverage](python/README.md) and test the generated program
in the real VM. Both editors share the [CyberPi display and controls](python/display/README.md).
The window moves and scales independently of the output. The display guide includes
the API matrix, graphics examples, screenshots, test commands and device probes.

- `PythonProgram` owns one disposable worker per start. `program.ts` describes
  status, diagnostics, output and an array of active source locations.
  The worker runs the source unchanged. Both editors receive live line samples.
  The firmware exchanges motor commands, sensors and simulated time through
  `python/bridge.ts` and the public RobotAPI. The simulation owns the 60 Hz
  clock. Rendering has its own schedule.
- The generator marks statement boundaries with temporary numeric indices
  before Blockly adds indentation, comments, imports and variable definitions.
  It consumes these boundaries while assembling the final lines. The innermost
  statement owns each executable line, including empty suites and branch headers.
  Decorator and function header belong to their event block. Imports, automatic
  declarations and colour lookup tables have no block. Neither the indices
  nor workspace IDs are written to the source. A division by zero selects the
  division expression when the statement contains exactly one.
- Blockly resolves samples against the snapshot captured at Start. Pause holds
  all current highlights and any pending reply. Stop, completion, collision,
  reset, a change of scenario or controller, and unmount terminate the worker.
  A stale reply cannot affect the next run. A runtime error stops the motors
  and retains its highlight until editing, stopping or starting again.
  Generation errors are reported before creating a worker.
- Each event becomes a decorated function in Blockly insertion order
  (`getTopBlocks(false)`, also used by the version 1 serializer). Moving a
  stack preserves that order. The generator counts entries per event and
  reserves function names through Blockly’s name database. It collects
  imports, helpers and module-level variable initializers once. Each stack
  declaring assignments or changes gets a corresponding `global` declaration.
  The original `robot_start` type and saved IDs are retained. The importer
  clears legacy deletion locks on event blocks.
- [Concurrent execution](screenshots/concurrent.png) uses one interpreter,
  shared globals and one set of simulated peripherals. Every suspended
  handler contributes its last user line to the same tick response. Blockly
  updates only changed highlights. CodeMirror marks the unique active lines.
  See [the port and scheduling notes](python/README.md#ereignisse-im-interpreter)
  for limits and differences from the device.
- **Aussehen → gib aus** uses MicroPython `print`. **Programmausgabe** retains
  up to 5,000 simulation lines of 512 characters each, limited to 2 MiB of
  UTF-8 text including newlines, until reset or a new run.
- `blockly/serialization.ts` uses Blockly JSON serialization inside a version 1
  wrapper. Imports are bounded to 500 KB and 1,000 supported blocks, validated
  in a temporary workspace and never run automatically. The editor initially
  keeps programs in memory. Selecting automatic local saving explicitly reads
  and restores the previous workspace, if present, then saves changes under
  `pmg-mbot2-blockly-program-v1`. Unchecking or deleting the local copy removes
  that key alone. Export and import use device files. Optional transfers to
  the iPad app require an explicit request. See the [hardware guide](hardware/README.md)
  for pairing, privacy, screenshots and the physical validation checklist.
- `blockly/examples.ts` provides straight travel with waiting, a timed square,
  ultrasonic stopping and a four-probe line follower. The last two use only
  simulated sensor readings and public motor operations. **Abstand ausgeben**
  prints a label followed by the current ultrasonic distance in cm.
  Both editors include five event examples for independent LED and counter
  loops, buttons, joystick control, shared variables and obstacle monitoring.

See the [runtime notes and measurements](python/README.md) for tracing,
timing, compatibility limits and reproducible builds.

Blockly 12.5.1 (Apache-2.0) runs locally. The required media are served from
the same origin under the Vite base path. The directory includes the license
and attribution. Audio feedback is disabled. See
`public/mbot2-third-party-licenses.txt` for notices.

## Placing the robot

Select **Szenario** in the simulation pane to load a map. In the **2D** view,
drag the robot with a mouse or finger and drag the round arrow to aim it.
The two rotation buttons turn it in 15° steps. With keyboard focus on the robot,
arrow keys move it by 1 cm, Shift + Left/Right turn it by 5° and Escape deselects.
Dragging the background still pans the map.

**Stopp** releases the robot for placement. **Pause** keeps it locked for
**Fortsetzen**. **Start** after stopping creates a fresh program execution at
the current pose. Only **Zurücksetzen** or a scenario or controller change
restores the initial simulation state.

Placement goes through the simulator outside `RobotAPI`. The rotated footprint
must fit inside the map and clear obstacles. Moving the robot by hand starts a
new trajectory, preserves elapsed time and encoders, and updates the relative
gyro by the angle turned. The heading wraps at 360° while the gyro retains
the signed rotation. Sensors and both views use the same updated snapshot.
After contact, a new run can reverse away. The mission remembers a collision
until the simulation resets.

## Responsive workspace

`Workspace` arranges one editor (including its own header actions) and one
output pane. The toolbar and both pane contents come from the parent.
`Mbot2` owns the simulation runtime, execution and shared snapshot. To use
another editor later, supply its content and toolbar actions in the same
slots and connect its controller in the parent.

The simulator imports the MIT-licensed `Group`, `Panel` and `Separator`
from react-resizable-panels 4.28.1. Drag the divider or focus it and use
arrow keys. A ResizeObserver selects a split from the available dimensions.
Only pointer and keyboard layout changes update the two in-memory percentages.
Layout changes do not use storage or make any network requests.

Choose **Programm** and **Simulation** under **Arbeitsbereich**. At least
one stays visible. When space is tight, checking one switches directly to
that pane. The hidden pane stays mounted and inert. Blockly resizes on
reveal, and the previous split returns when space permits.

The dropdown next to **Szenario** controls **2D** and **3D** independently
of the workspace layout. Both views share the snapshot and trajectory.
Each view has its own **Kamera** and **Einblendungen** menus at the top
right. Press Escape to return to the trigger or tap outside to dismiss.
The plus and minus buttons zoom the 2D map from 50% to 400% or adjust the
3D distance to the orbit target. In small views they move into **Kamera**,
which also resets the view. Pan, zoom, presets and layer choices survive
view switches. The Three.js scene loads on first use and stops drawing
when hidden. **Messwerte** shows the four probes in physical order.
**RGB** opens detailed live readings.

With only **Programm** checked, the **Simulation** button at the bottom
right opens the same output in a non-modal window. Drag the arrows at the
top left to move it or the diagonal grip to resize it down to 176 × 164 CSS
pixels. Both work with mouse, touch or the arrow keys after focusing the
handle (Shift for larger steps). Compact windows hide the readings panel
and lower-right grip to leave space for the map.

**Vollbild im Simulationsfenster** fills the floating window with the
selected views. The top-left handles and 2D robot placement remain usable.
The upper-right button or Escape restores the controls. This setting is
independent of Toolbox fullscreen. Close the window with × or Escape.
Closing returns focus to the launcher and leaves execution running.
Switching layouts closes the window. Its size and position stay in memory
until the simulator unmounts and are constrained to the current viewport.

Only **Vollbild im Simulationsfenster** overlays **gib aus** lines at the
bottom of the window. Up to ten recent lines stack upwards as space permits.
Each expires three seconds after printing, even while the program is paused
or the window is outside fullscreen.
Reduced motion skips the animation. The full **Programmausgabe** panel
retains its history independently of the overlay.

Screenshots from the static preview in Chromium show the
[desktop split at 1440 × 900](screenshots/desktop.png),
[focused tablet editor at 1024 × 768](screenshots/tablet.png),
[floating simulation in program focus at 1366 × 768](screenshots/window.png),
[same window in fullscreen mode](screenshots/window-fullscreen.png) and
[simultaneous 2D and 3D views at 1024 × 768](screenshots/dual.png).
